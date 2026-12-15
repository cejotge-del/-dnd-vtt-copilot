/**
 * Adapter fuer die Klassen-JSON (Schema v3) und den Class-Feature-Loader.
 * Konvertiert Daten, ohne die Eingabe zu veraendern. Fehlende Automationspakete
 * werden nicht erfunden: entsprechende Merkmale bleiben reine Metadaten.
 */
import type { AutomationPackage } from "../automation/automation-schema";
import type { ClassFeatureRecord, ClassFeatureSource } from "./class-feature-loader";

export type RawClassFeature = {
  id: string;
  unlockLevel: number;
  automation?: string;
  automationPackage?: AutomationPackage;
};

export type RawSubclass = {
  id: string;
  classId: string;
  unlockClassLevel: number;
  features: RawClassFeature[];
};

export type RawClassData = {
  schemaVersion: number;
  id: string;
  features: RawClassFeature[];
  subclasses?: RawSubclass[];
};

export type ClassDataConversion = {
  source: ClassFeatureSource;
  warnings: string[];
  errors: string[];
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isValidLevel(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 20;
}

/**
 * Automationspakete behalten ihre originalen sourceId-Werte.
 * Der Loader muss sourceId daher als eigene, stabile ID behandeln und darf
 * sie nicht pauschal mit der Merkmals-ID gleichsetzen.
 */
export function convertClassData(raw: RawClassData): ClassDataConversion {
  const warnings: string[] = [];
  const errors: string[] = [];
  const features: ClassFeatureRecord[] = [];
  const seen = new Set<string>();

  if (raw.schemaVersion !== 3) errors.push("Erwartet wird Klassen-Schema 3.");
  if (!raw.id) errors.push("Klassen-ID fehlt.");
  if (!Array.isArray(raw.features)) errors.push("Klassenmerkmale fehlen.");

  function add(feature: RawClassFeature, subclassId?: string): void {
    if (!feature || typeof feature.id !== "string" || !feature.id) {
      errors.push("Merkmal ohne gueltige ID.");
      return;
    }
    const key = `${subclassId ?? "base"}:${feature.id}`;
    if (seen.has(key)) {
      errors.push(`Doppeltes Merkmal: ${key}`);
      return;
    }
    seen.add(key);
    if (!isValidLevel(feature.unlockLevel)) {
      errors.push(`Ungueltige Freischaltungsstufe: ${key}`);
      return;
    }
    if (feature.automation === "package-defined" && !feature.automationPackage) {
      errors.push(`Automationspaket fehlt: ${key}`);
    }
    if (!feature.automationPackage && feature.automation !== "display-only") {
      warnings.push(`Noch keine ausfuehrbare Automation fuer ${key}.`);
    }
    const record: ClassFeatureRecord = {
      id: feature.id,
      classId: raw.id,
      level: feature.unlockLevel,
      ...(subclassId ? { subclassId } : {}),
      ...(feature.automationPackage ? { automation: clone(feature.automationPackage) } : {}),
    };
    features.push(record);
  }

  if (Array.isArray(raw.features)) raw.features.forEach(feature => add(feature));
  for (const subclass of raw.subclasses ?? []) {
    if (subclass.classId !== raw.id) {
      errors.push(`Falsche Klassen-ID bei Unterklasse ${subclass.id}.`);
      continue;
    }
    if (!isValidLevel(subclass.unlockClassLevel)) {
      errors.push(`Ungueltige Unterklassenstufe: ${subclass.id}.`);
      continue;
    }
    for (const feature of subclass.features ?? []) {
      if (feature.unlockLevel < subclass.unlockClassLevel) {
        errors.push(`Unterklassenmerkmal zu frueh: ${subclass.id}:${feature.id}.`);
        continue;
      }
      add(feature, subclass.id);
    }
  }

  return { source: { classId: raw.id, features }, warnings, errors };
}
