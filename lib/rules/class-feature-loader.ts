import type { AutomationPackage } from "../automation/automation-schema";
import {
  evaluatePredicate,
  rebuildAutomationState,
  type ActiveAutomationSelection,
  type AutomationContext,
  type AutomationState,
} from "./automation-engine";

export type ClassFeatureRecord = {
  id: string;
  classId: string;
  level: number;
  subclassId?: string;
  optional?: boolean;
  automation?: AutomationPackage;
};
export type ClassFeatureSource = { classId: string; features: ClassFeatureRecord[] };
export type CharacterClassProgress = { classId: string; level: number; subclassId?: string };
export type LoadedClassFeatures = {
  features: ClassFeatureRecord[];
  selections: ActiveAutomationSelection[];
  state: AutomationState;
  errors: string[];
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
function selectionId(characterId: string, feature: ClassFeatureRecord): string {
  return ["class-feature", characterId, feature.classId, feature.subclassId ?? "base", feature.level, feature.id].join(":");
}
function validate(source: ClassFeatureSource): string[] {
  const errors: string[] = [];
  const keys = new Set<string>();
  if (!source.classId) errors.push("Klassen-ID fehlt.");
  for (const feature of source.features) {
    if (!feature.id) errors.push("Merkmals-ID fehlt.");
    const key = `${feature.subclassId ?? "base"}:${feature.id}`;
    if (keys.has(key)) errors.push(`Doppelte Merkmals-ID: ${key}`);
    keys.add(key);
    if (feature.classId !== source.classId) errors.push(`Falsche Klassen-ID: ${key}`);
    if (!Number.isInteger(feature.level) || feature.level < 1 || feature.level > 20) {
      errors.push(`Ungültige Freischaltungsstufe: ${key}`);
    }
    const automation = feature.automation;
    if (!automation) continue;
    // sourceId ist die ID des Automationspakets und muss nicht der Merkmals-ID entsprechen.
    if (!automation.source.sourceId) errors.push(`Automations-sourceId fehlt: ${key}`);
    if (automation.source.classId && automation.source.classId !== feature.classId) {
      errors.push(`Automations-Klassen-ID stimmt nicht: ${key}`);
    }
    if (automation.source.subclassId && automation.source.subclassId !== feature.subclassId) {
      errors.push(`Automations-Unterklasse stimmt nicht: ${key}`);
    }
    if (automation.source.grantedAtClassLevel !== undefined && automation.source.grantedAtClassLevel !== feature.level) {
      errors.push(`Automations-Freischaltungsstufe stimmt nicht: ${key}`);
    }
  }
  return errors;
}
function localContext(context: AutomationContext, progress: CharacterClassProgress): AutomationContext {
  const next = clone(context);
  const classes = next.classes && typeof next.classes === "object"
    ? clone(next.classes as Record<string, unknown>) : {};
  const current = classes[progress.classId] && typeof classes[progress.classId] === "object"
    ? classes[progress.classId] as Record<string, unknown> : {};
  classes[progress.classId] = { ...current, level: progress.level, subclassId: progress.subclassId };
  next.classes = classes;
  return next;
}
export function availableClassFeatures(
  source: ClassFeatureSource,
  progress: CharacterClassProgress,
  context: AutomationContext,
  optionalFeatureIds: ReadonlySet<string> = new Set(),
): ClassFeatureRecord[] {
  if (source.classId !== progress.classId) return [];
  const current = localContext(context, progress);
  return source.features
    .filter(feature => feature.level <= progress.level)
    .filter(feature => !feature.subclassId || feature.subclassId === progress.subclassId)
    .filter(feature => !feature.optional || optionalFeatureIds.has(feature.id))
    .filter(feature => !feature.automation?.prerequisites || evaluatePredicate(feature.automation.prerequisites, current))
    .sort((a, b) => a.level - b.level || a.id.localeCompare(b.id))
    .map(clone);
}
export function loadClassFeatures(
  characterId: string,
  source: ClassFeatureSource,
  progress: CharacterClassProgress,
  context: AutomationContext,
  optionalFeatureIds: ReadonlySet<string> = new Set(),
): LoadedClassFeatures {
  const errors = validate(source);
  if (!characterId) errors.push("Charakter-ID fehlt.");
  if (!Number.isInteger(progress.level) || progress.level < 1 || progress.level > 20) errors.push("Ungültige Klassenstufe.");
  if (source.classId !== progress.classId) errors.push("Klassenkonflikt.");
  const current = localContext(context, progress);
  const empty = (): LoadedClassFeatures => ({
    features: [], selections: [], state: rebuildAutomationState([], current), errors,
  });
  if (errors.length) return empty();
  const features = availableClassFeatures(source, progress, current, optionalFeatureIds);
  const selections: ActiveAutomationSelection[] = features.flatMap(feature => {
    if (!feature.automation) return [];
    const id = selectionId(characterId, feature);
    const automation = clone(feature.automation);
    automation.source.sourceSelectionId = id;
    automation.source.classId = feature.classId;
    automation.source.subclassId = feature.subclassId;
    automation.source.grantedAtClassLevel = feature.level;
    return [{ sourceSelectionId: id, package: automation }];
  });
  const state = rebuildAutomationState(selections, current);
  errors.push(...state.validationErrors);
  if (state.activeSelectionIds.length !== selections.length && !errors.length) {
    errors.push("Nicht alle Automationspakete wurden aktiviert.");
  }
  if (errors.length) return empty();
  return { features, selections, state, errors: [] };
}
export function reloadClassFeatures(
  characterId: string,
  source: ClassFeatureSource,
  previous: LoadedClassFeatures,
  progress: CharacterClassProgress,
  context: AutomationContext,
  optionalFeatureIds: ReadonlySet<string> = new Set(),
): LoadedClassFeatures {
  const next = loadClassFeatures(characterId, source, progress, context, optionalFeatureIds);
  return next.errors.length ? previous : next;
}
