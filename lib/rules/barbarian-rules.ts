export type BarbarianSubclassId = "path-berserker" | "path-zealot" | "path-world-tree" | "path-wild-heart";
export type WildHeartRage = "eagle" | "bear" | "wolf";
export type WildHeartAspect = "owl" | "salmon" | "panther";
export type WildHeartPower = "falcon" | "lion" | "ram";
export type BrutalStrikeEffect = "forceful" | "hamstring" | "sundering" | "staggering";

export type BarbarianSelections = {
  subclassId?: BarbarianSubclassId;
  weaponMasteryIds: string[];
  primalKnowledgeSkill?: "acrobatics" | "intimidation" | "stealth" | "survival" | "perception";
  featsByLevel: Partial<Record<4 | 8 | 12 | 16 | 19, string>>;
  wildHeartRage?: WildHeartRage;
  wildHeartAspect?: WildHeartAspect;
  wildHeartPower?: WildHeartPower;
};

export const BARBARIAN_PROGRESSION = [
  null,
  { proficiency: 2, rages: 2, rageDamage: 2, masteries: 2 },
  { proficiency: 2, rages: 2, rageDamage: 2, masteries: 2 },
  { proficiency: 2, rages: 3, rageDamage: 2, masteries: 2 },
  { proficiency: 2, rages: 3, rageDamage: 2, masteries: 3 },
  { proficiency: 3, rages: 3, rageDamage: 2, masteries: 3 },
  { proficiency: 3, rages: 4, rageDamage: 2, masteries: 3 },
  { proficiency: 3, rages: 4, rageDamage: 2, masteries: 3 },
  { proficiency: 3, rages: 4, rageDamage: 2, masteries: 3 },
  { proficiency: 4, rages: 4, rageDamage: 3, masteries: 3 },
  { proficiency: 4, rages: 4, rageDamage: 3, masteries: 4 },
  { proficiency: 4, rages: 4, rageDamage: 3, masteries: 4 },
  { proficiency: 4, rages: 5, rageDamage: 3, masteries: 4 },
  { proficiency: 5, rages: 5, rageDamage: 3, masteries: 4 },
  { proficiency: 5, rages: 5, rageDamage: 3, masteries: 4 },
  { proficiency: 5, rages: 5, rageDamage: 3, masteries: 4 },
  { proficiency: 5, rages: 5, rageDamage: 4, masteries: 4 },
  { proficiency: 6, rages: 6, rageDamage: 4, masteries: 4 },
  { proficiency: 6, rages: 6, rageDamage: 4, masteries: 4 },
  { proficiency: 6, rages: 6, rageDamage: 4, masteries: 4 },
  { proficiency: 6, rages: 6, rageDamage: 4, masteries: 4 },
] as const;

export const BASE_FEATURE_LEVELS = {
  rage: 1, unarmoredDefense: 1, weaponMastery: 1, dangerSense: 2,
  recklessAttack: 2, subclass: 3, primalKnowledge: 3, feat: 4,
  fastMovement: 5, extraAttack: 5, subclassFeature6: 6,
  instinctivePounce: 7, feralInstinct: 7, brutalStrike: 9,
  subclassFeature10: 10, relentlessRage: 11, improvedBrutalStrike: 13,
  subclassFeature14: 14, persistentRage: 15, improvedBrutalStrike2: 17,
  indomitableMight: 18, epicBoon: 19, primalChampion: 20,
} as const;

export function progressionAt(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 20) throw new RangeError("Barbarenstufe muss 1 bis 20 sein.");
  return BARBARIAN_PROGRESSION[level]!;
}

export function zealotHealingDice(level: number): number {
  if (level >= 17) return 7;
  if (level >= 12) return 6;
  if (level >= 6) return 5;
  return level >= 3 ? 4 : 0;
}

export function validateBarbarianSelections(level: number, value: BarbarianSelections): string[] {
  const errors: string[] = [];
  const p = progressionAt(level);
  if (value.weaponMasteryIds.length !== p.masteries) errors.push(`Genau ${p.masteries} Waffenmeisterungen erforderlich.`);
  if (new Set(value.weaponMasteryIds).size !== value.weaponMasteryIds.length) errors.push("Waffenmeisterungen müssen verschieden sein.");
  if (level >= 3 && !value.subclassId) errors.push("Ab Stufe 3 ist eine Unterklasse erforderlich.");
  if (level >= 3 && !value.primalKnowledgeSkill) errors.push("Ab Stufe 3 ist eine Urwissen-Fertigkeit erforderlich.");
  for (const featLevel of [4, 8, 12, 16, 19] as const) if (level >= featLevel && !value.featsByLevel[featLevel]) errors.push(`Talentwahl für Stufe ${featLevel} fehlt.`);
  if (value.subclassId === "path-wild-heart") {
    if (level >= 3 && !value.wildHeartRage) errors.push("Kampfrausch der Wildnis fehlt.");
    if (level >= 6 && !value.wildHeartAspect) errors.push("Aspekt der Wildnis fehlt.");
    if (level >= 14 && !value.wildHeartPower) errors.push("Macht der Wildnis fehlt.");
  }
  return errors;
}
