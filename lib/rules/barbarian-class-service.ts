/**
 * Verbindet die Barbaren-Klassendaten (Schema 3) mit dem Class-Feature-Loader.
 * Alle Berechnungen sind unveraenderlich: Bei Unterklassenwechsel oder
 * Rueckstufung wird der abgeleitete Zustand vollstaendig neu aufgebaut.
 * Die Auswahlverwaltung (Talente, Waffenmeisterung usw.) ist separat.
 */
import { convertClassData, type RawClassData } from "./barbarian-data-adapter";
import {
  loadClassFeatures,
  reloadClassFeatures,
  type CharacterClassProgress,
  type LoadedClassFeatures,
} from "./class-feature-loader";
import type { AutomationContext } from "./automation-engine";

export type BarbarianClassResult = {
  loaded: LoadedClassFeatures;
  warnings: string[];
  errors: string[];
};

function validateProgress(progress: CharacterClassProgress): string[] {
  const errors: string[] = [];
  if (progress.classId !== "barbarian") errors.push("Nur die Klasse barbarian wird unterstuetzt.");
  if (!Number.isInteger(progress.level) || progress.level < 1 || progress.level > 20) {
    errors.push("Die Barbarenstufe muss zwischen 1 und 20 liegen.");
  }
  if (progress.level < 3 && progress.subclassId) {
    errors.push("Eine Unterklasse ist erst ab Barbarenstufe 3 erlaubt.");
  }
  return errors;
}

export function loadBarbarianClass(
  characterId: string,
  raw: RawClassData,
  progress: CharacterClassProgress,
  context: AutomationContext,
  optionalFeatureIds: ReadonlySet<string> = new Set(),
): BarbarianClassResult {
  const converted = convertClassData(raw);
  const errors = [...converted.errors, ...validateProgress(progress)];
  if (raw.id !== "barbarian") errors.push("Die Quelldaten sind keine Barbarenklasse.");
  if (progress.subclassId && !(raw.subclasses ?? []).some(subclass => subclass.id === progress.subclassId)) {
    errors.push(`Unbekannte Barbaren-Unterklasse: ${progress.subclassId}`);
  }
  if (errors.length) {
    return {
      loaded: { features: [], selections: [], state: {} as LoadedClassFeatures["state"], errors },
      warnings: converted.warnings,
      errors,
    };
  }
  const loaded = loadClassFeatures(characterId, converted.source, progress, context, optionalFeatureIds);
  return { loaded, warnings: converted.warnings, errors: loaded.errors };
}

/**
 * Atomarer Wechsel: Bei Fehlern bleibt der gesamte alte Zustand erhalten.
 * Dies gilt auch, wenn eine Unterklasse nicht existiert oder zu frueh
 * ausgewaehlt wird. Der Aufrufer speichert nur das zurueckgegebene Ergebnis.
 */
export function changeBarbarianClass(
  characterId: string,
  raw: RawClassData,
  previous: BarbarianClassResult,
  progress: CharacterClassProgress,
  context: AutomationContext,
  optionalFeatureIds: ReadonlySet<string> = new Set(),
): BarbarianClassResult {
  const converted = convertClassData(raw);
  const errors = [...converted.errors, ...validateProgress(progress)];
  if (raw.id !== "barbarian") errors.push("Die Quelldaten sind keine Barbarenklasse.");
  if (progress.subclassId && !(raw.subclasses ?? []).some(subclass => subclass.id === progress.subclassId)) {
    errors.push(`Unbekannte Barbaren-Unterklasse: ${progress.subclassId}`);
  }
  if (errors.length) return { ...previous, errors };

  const loaded = reloadClassFeatures(
    characterId,
    converted.source,
    previous.loaded,
    progress,
    context,
    optionalFeatureIds,
  );
  if (loaded === previous.loaded) {
    return { ...previous, errors: ["Klassenwechsel fehlgeschlagen; bisheriger Zustand erhalten."] };
  }
  return { loaded, warnings: converted.warnings, errors: [] };
}
