import type {
  AutomationPackage,
  ChoiceOption,
  FollowUpChoice,
} from "../automation/automation-schema";
import {
  evaluatePredicate,
  rebuildAutomationState,
  resolveFormula,
  type ActiveAutomationSelection,
  type AutomationContext,
  type AutomationState,
} from "./automation-engine";
import type {
  LevelChoice,
  LevelChoiceGroup,
  LevelSnapshot,
  SelectionHistory,
} from "./level-selection-manager";

export type DependencyCatalog = Record<string, AutomationPackage>;

export type NestedChoiceAnswers = Record<string, Record<string, string[]>>;

export type DependencyBuildResult = {
  state: AutomationState;
  selections: ActiveAutomationSelection[];
  errors: string[];
};

export type DependencyBuildOptions = {
  nestedAnswers?: NestedChoiceAnswers;
  allowOptionalChoices?: boolean;
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildLevelContext(
  context: AutomationContext,
  classId: string,
  level: number,
): AutomationContext {
  const next = clone(context);
  const classes =
    next.classes && typeof next.classes === "object"
      ? clone(next.classes as Record<string, unknown>)
      : {};
  const existing =
    classes[classId] && typeof classes[classId] === "object"
      ? (classes[classId] as Record<string, unknown>)
      : {};
  classes[classId] = { ...existing, level };
  next.classes = classes;
  return next;
}

function latestSnapshot(
  history: SelectionHistory,
  group: LevelChoiceGroup,
  level: number,
): LevelSnapshot | undefined {
  const snapshot = history.snapshots
    .filter(
      item =>
        item.classId === group.classId &&
        item.choiceGroupId === group.choiceGroupId &&
        item.level <= level,
    )
    .sort((left, right) => right.level - left.level)[0];
  return snapshot ? clone(snapshot) : undefined;
}

function optionMap(choice: FollowUpChoice): Map<string, ChoiceOption> | undefined {
  if (choice.source.type !== "fixed-options") return undefined;
  return new Map((choice.source.options ?? []).map(option => [option.id, option]));
}

function resolveChildPackage(
  value: string,
  fixedOptions: Map<string, ChoiceOption> | undefined,
  catalog: DependencyCatalog,
): AutomationPackage | undefined {
  return fixedOptions?.get(value)?.automation ?? catalog[value];
}

function validateChoiceAnswers(
  choice: FollowUpChoice,
  values: string[],
  context: AutomationContext,
  allowOptionalChoices: boolean,
): string[] {
  const errors: string[] = [];
  const amount = resolveFormula(choice.choose, context);
  if (!Number.isInteger(amount) || amount < 0) {
    return [`Ungültige Auswahlanzahl: ${choice.id}`];
  }
  if (choice.required && values.length !== amount) {
    errors.push(`Falsche Anzahl für ${choice.id}: ${values.length} statt ${amount}`);
  } else if (!choice.required && !allowOptionalChoices && values.length === 0) {
    errors.push(`Optionale Auswahl ${choice.id} wurde noch nicht bestätigt.`);
  } else if (values.length > amount) {
    errors.push(`Zu viele Auswahlen für ${choice.id}: ${values.length} statt höchstens ${amount}`);
  }
  if (choice.uniqueSelections && new Set(values).size !== values.length) {
    errors.push(`Doppelte Folgeoption bei ${choice.id}`);
  }
  const fixedOptions = optionMap(choice);
  for (const value of values) {
    const fixed = fixedOptions?.get(value);
    if (fixedOptions && !fixed) {
      errors.push(`Ungültige Option ${value} für ${choice.id}`);
      continue;
    }
    if (fixed?.prerequisites && !evaluatePredicate(fixed.prerequisites, context)) {
      errors.push(`Voraussetzungen der Folgeoption nicht erfüllt: ${value}`);
    }
  }
  return errors;
}

function selectionRoot(
  group: LevelChoiceGroup,
  snapshot: LevelSnapshot,
  choice: LevelChoice,
): string {
  return `${group.classId}:${group.choiceGroupId}:${snapshot.level}:${choice.slotId}`;
}

export function buildSelectionDependencies(
  history: SelectionHistory,
  group: LevelChoiceGroup,
  level: number,
  context: AutomationContext,
  catalog: DependencyCatalog,
  options: DependencyBuildOptions = {},
): DependencyBuildResult {
  const errors: string[] = [];
  const selections: ActiveAutomationSelection[] = [];
  const snapshot = latestSnapshot(history, group, level);
  const localContext = buildLevelContext(context, group.classId, level);
  if (!snapshot) {
    return {
      state: rebuildAutomationState([], localContext),
      selections,
      errors,
    };
  }
  const mainOptions = new Map(group.options.map(option => [option.id, option]));
  const usedSlots = new Set<string>();
  const usedSelectionIds = new Set<string>();

  function attach(
    automationPackage: AutomationPackage,
    selectionId: string,
    answers: Record<string, string[]>,
    ancestry: string[],
  ): void {
    if (usedSelectionIds.has(selectionId)) {
      errors.push(`Doppelte Auswahl-ID: ${selectionId}`);
      return;
    }
    if (ancestry.includes(automationPackage.source.sourceId)) {
      errors.push(
        `Zyklische Folgeauswahl: ${[
          ...ancestry,
          automationPackage.source.sourceId,
        ].join(" -> ")}`,
      );
      return;
    }
    if (!evaluatePredicate(automationPackage.prerequisites, localContext)) {
      errors.push(`Voraussetzungen nicht erfüllt: ${automationPackage.source.sourceId}`);
      return;
    }
    usedSelectionIds.add(selectionId);
    const instance = clone(automationPackage);
    instance.source.sourceSelectionId = selectionId;
    selections.push({ sourceSelectionId: selectionId, package: instance });
    const ancestryPath = [...ancestry, instance.source.sourceId];

    for (const followUp of instance.followUpChoices ?? []) {
      const values = answers[followUp.id] ?? [];
      errors.push(
        ...validateChoiceAnswers(
          followUp,
          values,
          localContext,
          options.allowOptionalChoices ?? true,
        ),
      );
      const fixedOptions = optionMap(followUp);
      for (let index = 0; index < values.length; index += 1) {
        const value = values[index];
        const child = resolveChildPackage(value, fixedOptions, catalog);
        if (!child) {
          errors.push(`Kein Automatisierungspaket für Folgeoption ${value}`);
          continue;
        }
        const childId = `${selectionId}/${followUp.id}/${index}/${value}`;
        const childAnswers = options.nestedAnswers?.[childId] ?? {};
        attach(child, childId, childAnswers, ancestryPath);
      }
    }
  }

  for (const chosen of snapshot.selections) {
    if (!chosen.slotId || usedSlots.has(chosen.slotId)) {
      errors.push(`Doppelte oder leere Slot-ID: ${chosen.slotId}`);
      continue;
    }
    usedSlots.add(chosen.slotId);
    const option = mainOptions.get(chosen.optionId);
    if (!option) {
      errors.push(`Unbekannte Hauptoption: ${chosen.optionId}`);
      continue;
    }
    attach(
      option.package,
      selectionRoot(group, snapshot, chosen),
      chosen.followUps ?? {},
      [],
    );
  }

  if (errors.length) {
    return {
      state: rebuildAutomationState([], localContext),
      selections: [],
      errors,
    };
  }

  let remaining = selections;
  let state = rebuildAutomationState(remaining, localContext);
  for (let pass = 0; pass <= selections.length; pass += 1) {
    const accepted = new Set(state.activeSelectionIds);
    const filtered = remaining.filter(selection => accepted.has(selection.sourceSelectionId));
    if (filtered.length === remaining.length) break;
    remaining = filtered;
    state = rebuildAutomationState(remaining, localContext);
  }
  errors.push(...state.validationErrors);
  if (errors.length || state.activeSelectionIds.length !== selections.length) {
    return {
      state: rebuildAutomationState([], localContext),
      selections: [],
      errors: errors.length ? errors : ["Nicht alle abhängigen Quellen sind aktiv."],
    };
  }
  return { state, selections, errors: [] };
}

export function removeDependencyBranch(
  selections: ActiveAutomationSelection[],
  rootSelectionId: string,
  context: AutomationContext,
): DependencyBuildResult {
  const prefix = `${rootSelectionId}/`;
  const remaining = selections.filter(
    selection =>
      selection.sourceSelectionId !== rootSelectionId &&
      !selection.sourceSelectionId.startsWith(prefix),
  );
  const state = rebuildAutomationState(remaining, context);
  return {
    state,
    selections: remaining,
    errors: state.validationErrors,
  };
}

export function replaceDependencyBranch(
  selections: ActiveAutomationSelection[],
  oldRootSelectionId: string,
  replacement: ActiveAutomationSelection[],
  context: AutomationContext,
): DependencyBuildResult {
  const removed = removeDependencyBranch(selections, oldRootSelectionId, context);
  const ids = new Set(removed.selections.map(selection => selection.sourceSelectionId));
  const errors: string[] = [];
  for (const selection of replacement) {
    if (ids.has(selection.sourceSelectionId)) {
      errors.push(`Doppelte Auswahl-ID: ${selection.sourceSelectionId}`);
    }
    ids.add(selection.sourceSelectionId);
  }
  if (errors.length) return { state: removed.state, selections: removed.selections, errors };
  const nextSelections = [...removed.selections, ...clone(replacement)];
  const state = rebuildAutomationState(nextSelections, context);
  errors.push(...state.validationErrors);
  return errors.length
    ? { state: removed.state, selections: removed.selections, errors }
    : { state, selections: nextSelections, errors: [] };
}
