import type { AutomationPackage } from "../automation/automation-schema";
import {
  rebuildAutomationState,
  resolveFormula,
  type ActiveAutomationSelection,
  type AutomationContext,
  type AutomationState,
} from "./automation-engine";

export type LevelChoice = {
  slotId: string;
  optionId: string;
  followUps?: Record<string, string[]>;
};

export type LevelSnapshot = {
  classId: string;
  level: number;
  choiceGroupId: string;
  selections: LevelChoice[];
};

export type SelectionHistory = { snapshots: LevelSnapshot[] };

export type LevelOption = {
  id: string;
  package: AutomationPackage;
  repeatable?: boolean;
  uniqueFollowUpChoiceIds?: string[];
};

export type LevelChoiceGroup = {
  classId: string;
  choiceGroupId: string;
  slotsByLevel: Record<number, number>;
  options: LevelOption[];
  mode: "full-reselection" | "official-one-replacement";
};

export type LevelSelectionResult = {
  history: SelectionHistory;
  state: AutomationState;
  errors: string[];
  accepted: boolean;
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function snapshotKey(
  value: Pick<LevelSnapshot, "classId" | "choiceGroupId" | "level">,
): string {
  return `${value.classId}:${value.choiceGroupId}:${value.level}`;
}

export function snapshotAt(
  history: SelectionHistory,
  classId: string,
  groupId: string,
  level: number,
): LevelSnapshot | undefined {
  const found = history.snapshots.find(
    snapshot =>
      snapshot.classId === classId &&
      snapshot.choiceGroupId === groupId &&
      snapshot.level === level,
  );
  return found ? clone(found) : undefined;
}

export function latestSnapshotAtOrBefore(
  history: SelectionHistory,
  classId: string,
  groupId: string,
  level: number,
): LevelSnapshot | undefined {
  const found = history.snapshots
    .filter(
      snapshot =>
        snapshot.classId === classId &&
        snapshot.choiceGroupId === groupId &&
        snapshot.level <= level,
    )
    .sort((left, right) => right.level - left.level)[0];
  return found ? clone(found) : undefined;
}

function choiceKey(choice: LevelChoice): string {
  return JSON.stringify({
    optionId: choice.optionId,
    followUps: choice.followUps ?? {},
  });
}

function levelContext(
  context: AutomationContext,
  classId: string,
  level: number,
): AutomationContext {
  const next = clone(context);
  const classes =
    next.classes && typeof next.classes === "object"
      ? clone(next.classes as Record<string, unknown>)
      : {};
  const current =
    classes[classId] && typeof classes[classId] === "object"
      ? (classes[classId] as Record<string, unknown>)
      : {};
  classes[classId] = { ...current, level };
  next.classes = classes;
  return next;
}

function validateFollowUps(
  option: LevelOption,
  choice: LevelChoice,
  context: AutomationContext,
): string[] {
  const errors: string[] = [];
  const declared = new Map(
    (option.package.followUpChoices ?? []).map(rule => [rule.id, rule]),
  );
  for (const id of Object.keys(choice.followUps ?? {})) {
    if (!declared.has(id)) errors.push(`Unbekannte Folgeauswahl: ${id}`);
  }
  for (const [id, rule] of declared) {
    const values = choice.followUps?.[id] ?? [];
    const requiredCount = resolveFormula(rule.choose, context);
    if (!Number.isInteger(requiredCount) || requiredCount < 0) {
      errors.push(`Ungültige Auswahlanzahl für ${id}.`);
      continue;
    }
    if (rule.required && values.length !== requiredCount) {
      errors.push(`Folgeauswahl ${id} benötigt ${requiredCount} Einträge.`);
    } else if (values.length > requiredCount) {
      errors.push(`Folgeauswahl ${id} erlaubt höchstens ${requiredCount} Einträge.`);
    }
    if (rule.uniqueSelections && new Set(values).size !== values.length) {
      errors.push(`Doppelte Werte bei ${id}.`);
    }
    if (rule.source.type === "fixed-options") {
      const valid = new Set((rule.source.options ?? []).map(item => item.id));
      for (const value of values) {
        if (!valid.has(value)) errors.push(`Ungültige Folgeoption ${value} für ${id}.`);
      }
    }
  }
  return errors;
}

function validateSnapshot(
  group: LevelChoiceGroup,
  next: LevelSnapshot,
  previous: LevelSnapshot | undefined,
  context: AutomationContext,
): string[] {
  const errors: string[] = [];
  if (next.classId !== group.classId || next.choiceGroupId !== group.choiceGroupId) {
    errors.push("Klasse oder Auswahlgruppe stimmt nicht.");
  }
  if (!Number.isInteger(next.level) || next.level < 1 || next.level > 20) {
    errors.push("Ungültige Klassenstufe.");
  }
  const count = group.slotsByLevel[next.level];
  if (!Number.isInteger(count) || count < 0) {
    errors.push("Für diese Stufe fehlt die Auswahlanzahl.");
  } else if (next.selections.length !== count) {
    errors.push(`Auf Stufe ${next.level} müssen genau ${count} Plätze belegt sein.`);
  }
  const optionMap = new Map(group.options.map(option => [option.id, option]));
  if (optionMap.size !== group.options.length) errors.push("Doppelte Options-IDs im Katalog.");
  const usedSlots = new Set<string>();
  const occurrences = new Map<string, number>();
  const localContext = levelContext(context, group.classId, next.level);
  for (const choice of next.selections) {
    if (!choice.slotId || usedSlots.has(choice.slotId)) {
      errors.push(`Ungültige oder doppelte Slot-ID: ${choice.slotId}`);
    }
    usedSlots.add(choice.slotId);
    const option = optionMap.get(choice.optionId);
    if (!option) {
      errors.push(`Unbekannte Option: ${choice.optionId}`);
      continue;
    }
    occurrences.set(choice.optionId, (occurrences.get(choice.optionId) ?? 0) + 1);
    if (!option.repeatable && (occurrences.get(choice.optionId) ?? 0) > 1) {
      errors.push(`Option ${choice.optionId} ist nicht wiederholbar.`);
    }
    errors.push(...validateFollowUps(option, choice, localContext));
  }
  for (const option of group.options) {
    if (!option.repeatable) continue;
    for (const followUpId of option.uniqueFollowUpChoiceIds ?? []) {
      const values = next.selections
        .filter(choice => choice.optionId === option.id)
        .flatMap(choice => choice.followUps?.[followUpId] ?? []);
      if (new Set(values).size !== values.length) {
        errors.push(`${option.id}: ${followUpId} muss pro Wiederholung verschieden sein.`);
      }
    }
  }
  if (group.mode === "official-one-replacement" && previous) {
    const oldChoices = previous.selections.map(choiceKey);
    const newChoices = next.selections.map(choiceKey);
    const remaining = [...newChoices];
    let unchanged = 0;
    for (const oldChoice of oldChoices) {
      const index = remaining.indexOf(oldChoice);
      if (index >= 0) {
        unchanged += 1;
        remaining.splice(index, 1);
      }
    }
    const gainedSlots = Math.max(0, newChoices.length - oldChoices.length);
    if (
      oldChoices.length - unchanged > 1 ||
      newChoices.length - unchanged > gainedSlots + 1
    ) {
      errors.push("Im Regelmodus darf höchstens eine bestehende Auswahl ersetzt werden.");
    }
  }
  return errors;
}

function activeSelection(
  option: LevelOption,
  choice: LevelChoice,
  snapshot: LevelSnapshot,
): ActiveAutomationSelection {
  const sourceSelectionId = `${snapshotKey(snapshot)}:${choice.slotId}`;
  const automationPackage = clone(option.package);
  automationPackage.source.sourceSelectionId = sourceSelectionId;
  return { sourceSelectionId, package: automationPackage };
}

export function stateForLevel(
  history: SelectionHistory,
  group: LevelChoiceGroup,
  level: number,
  context: AutomationContext,
): AutomationState {
  const snapshot = latestSnapshotAtOrBefore(
    history,
    group.classId,
    group.choiceGroupId,
    level,
  );
  const localContext = levelContext(context, group.classId, level);
  if (!snapshot) return rebuildAutomationState([], localContext);
  const options = new Map(group.options.map(option => [option.id, option]));
  let selections = snapshot.selections.flatMap(choice => {
    const option = options.get(choice.optionId);
    return option ? [activeSelection(option, choice, snapshot)] : [];
  });
  let state = rebuildAutomationState(selections, localContext);
  for (let pass = 0; pass <= selections.length; pass += 1) {
    const accepted = new Set(state.activeSelectionIds);
    const filtered = selections.filter(selection => accepted.has(selection.sourceSelectionId));
    if (filtered.length === selections.length) break;
    selections = filtered;
    state = rebuildAutomationState(selections, localContext);
  }
  return state;
}

export function saveLevelSelection(
  history: SelectionHistory,
  group: LevelChoiceGroup,
  next: LevelSnapshot,
  context: AutomationContext,
): LevelSelectionResult {
  const previous = latestSnapshotAtOrBefore(
    history,
    group.classId,
    group.choiceGroupId,
    next.level - 1,
  );
  const errors = validateSnapshot(group, next, previous, context);
  if (errors.length) {
    return {
      history: clone(history),
      state: stateForLevel(history, group, next.level, context),
      errors,
      accepted: false,
    };
  }
  const updated = clone(history);
  updated.snapshots = updated.snapshots.filter(
    snapshot => snapshotKey(snapshot) !== snapshotKey(next),
  );
  updated.snapshots.push(clone(next));
  updated.snapshots.sort((left, right) => left.level - right.level);
  const state = stateForLevel(updated, group, next.level, context);
  if (
    state.validationErrors.length ||
    state.activeSelectionIds.length !== next.selections.length
  ) {
    return {
      history: clone(history),
      state: stateForLevel(history, group, next.level, context),
      errors: state.validationErrors.length
        ? state.validationErrors
        : ["Nicht alle Auswahlen sind aktivierbar."],
      accepted: false,
    };
  }
  return { history: updated, state, errors: [], accepted: true };
}

export function removeLevelSelection(
  history: SelectionHistory,
  classId: string,
  groupId: string,
  level: number,
): SelectionHistory {
  const next = clone(history);
  next.snapshots = next.snapshots.filter(
    snapshot =>
      !(
        snapshot.classId === classId &&
        snapshot.choiceGroupId === groupId &&
        snapshot.level === level
      ),
  );
  return next;
}
