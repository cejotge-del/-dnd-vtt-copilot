import type { AutomationPackage } from "../automation/automation-schema";

export const RULES_VERSION = "2024-1";
export const RULE_SCHEMA_VERSION = 3;

export type RuleId = string;
export type ClassId =
  | "barbarian" | "bard" | "cleric" | "druid" | "fighter" | "monk"
  | "paladin" | "ranger" | "rogue" | "sorcerer" | "warlock" | "wizard";

export type AbilityId =
  | "strength" | "dexterity" | "constitution"
  | "intelligence" | "wisdom" | "charisma";

export type SkillId =
  | "acrobatics" | "animal-handling" | "arcana" | "athletics"
  | "deception" | "history" | "insight" | "intimidation"
  | "investigation" | "medicine" | "nature" | "perception"
  | "performance" | "persuasion" | "religion"
  | "sleight-of-hand" | "stealth" | "survival";

export type SizeId = "tiny" | "small" | "medium" | "large" | "huge" | "gargantuan";
export type CreatureTypeId =
  | "aberration" | "beast" | "celestial" | "construct" | "dragon"
  | "elemental" | "fey" | "fiend" | "giant" | "humanoid"
  | "monstrosity" | "ooze" | "plant" | "undead";
export type FeatCategory = "origin" | "general" | "fighting-style" | "epic-boon";
export type ProficiencyType = "skill" | "saving-throw" | "armor" | "weapon" | "tool" | "language";
export type ArmorCategoryId = "light" | "medium" | "heavy" | "shield";
export type WeaponCategoryId = "simple" | "martial";
export type DistanceUnit = "meter" | "feet" | "kilometer" | "mile";
export type Distance = { value: number; unit: DistanceUnit };
export type RestType = "short-rest" | "long-rest" | "short-or-long-rest";
export type ResourceReset = "turn" | RestType | "initiative" | "dawn" | "never";
export type ActivationType = "passive" | "action" | "bonus-action" | "reaction" | "free" | "magic-action" | "special";
export type AutomationLevel = "display-only" | "selection" | "calculated" | "fully-automated";

export type RuleSource = { sourceId: string; sourceName: string; rulesVersion: string };
export type LocalizedText = { name: string; description?: string; shortDescription?: string };
export type AbilityScores = Record<AbilityId, number>;
export type DiceExpression = { count: number; die: number; modifier?: number; abilityModifier?: AbilityId };
export type NumericFormula = {
  base?: number; proficiencyBonusMultiplier?: number; characterLevelMultiplier?: number;
  classLevelMultiplier?: number; abilityModifier?: AbilityId; minimum?: number; maximum?: number;
};

export type RuleReference = {
  type: "class" | "subclass" | "species" | "background" | "feat" | "spell"
    | "equipment" | "feature" | "weapon" | "armor" | "tool" | "language" | "skill" | "creature";
  id: RuleId;
};

export type RuleCondition =
  | { type: "all"; conditions: RuleCondition[] }
  | { type: "any"; conditions: RuleCondition[] }
  | { type: "not"; condition: RuleCondition }
  | { type: "minimum-character-level"; level: number }
  | { type: "minimum-class-level"; classId: ClassId; level: number }
  | { type: "ability-score"; ability: AbilityId; minimum: number }
  | { type: "proficiency"; proficiencyType: ProficiencyType; proficiencyId: string }
  | { type: "feature"; featureId: RuleId }
  | { type: "selected-option"; choiceId: RuleId; optionId: RuleId }
  | { type: "spellcasting"; required: boolean }
  | { type: "custom"; key: string; value?: unknown };

export type ChoiceOption = {
  id: RuleId;
  label: string;
  description?: string;
  references?: RuleReference[];
  effects?: RuleEffect[];

  automationPackage?: AutomationPackage;
};
export type ChoiceSource =
  | { type: "fixed-options"; options: ChoiceOption[] }
  | { type: "reference-query"; referenceType: RuleReference["type"]; filters?: Record<string, unknown> };
export type RuleChoice = {
  id: RuleId;
  label: string;
  description?: string;
  choose: number;
  required: boolean;
  source: ChoiceSource;
  uniqueSelections?: boolean;

  /**
   * Automatisierung für den Auswahlvorgang selbst.
   *
   * Das wird beispielsweise verwendet für:
   * - vollständig neu wählbare Anrufungsgruppen,
   * - abhängige Folgeauswahlen,
   * - Auswahlvoraussetzungen,
   * - Rücknahme einer vollständigen Auswahlkette,
   * - Quellenverfolgung über sourceSelectionId.
   */
  automationPackage?: AutomationPackage;
};

export type RuleResource = {
  id: RuleId; name: string; description?: string;
  maximum: number | DiceExpression | NumericFormula;
  resetsOn: ResourceReset;
};

export type RuleEffect =
  | { type: "ability-increase"; ability: AbilityId; amount: number; maximumScore?: number }
  | { type: "proficiency"; proficiencyType: ProficiencyType; proficiencyId: string; expertise?: boolean }
  | { type: "movement"; movementType: "walk" | "climb" | "fly" | "swim" | "burrow"; distance: Distance | "walking-speed" }
  | { type: "sense"; sense: "darkvision" | "blindsight" | "tremorsense" | "truesight"; distance: Distance }
  | { type: "resistance"; damageType: string }
  | { type: "immunity"; immunityType: "damage" | "condition"; value: string }
  | { type: "armor-class"; base?: number; bonus?: number; abilityModifiers?: AbilityId[]; condition?: string }
  | { type: "hit-points"; amount?: number; perLevel?: number; abilityModifier?: AbilityId }
  | { type: "spell"; spellId: RuleId; alwaysPrepared?: boolean; usesSpellSlot?: boolean; spellcastingAbility?: AbilityId }
  | { type: "spell-choice"; spellListIds?: RuleId[]; levels?: number[]; choose: number; spellcastingAbility?: AbilityId }
  | { type: "resource"; resource: RuleResource }
  | { type: "custom"; key: string; value: unknown };

export type FeatureProgression = {
  classLevel: number; effects?: RuleEffect[]; choices?: RuleChoice[]; descriptionAddition?: string;
};
export type RuleFeature = {
  id: RuleId;
  text: LocalizedText;
  unlockLevel?: number;
  automation: AutomationLevel;

  activation?: {
    type: ActivationType;
    trigger?: string;
    duration?: {
      value: number;
      unit: "round" | "minute" | "hour" | "day";
    };
  };

  prerequisite?: RuleCondition;
  choices?: RuleChoice[];
  effects?: RuleEffect[];
  resources?: RuleResource[];
  progression?: FeatureProgression[];
  references?: RuleReference[];

  /**
   * Vollständiges maschinenlesbares Automatisierungspaket.
   *
   * Das Paket kann enthalten:
   * - Voraussetzungen,
   * - Aktionen und Reaktionen,
   * - Modifikatoren,
   * - Ressourcen,
   * - Schaden und Heilung,
   * - Resistenzen und Zustände,
   * - Folgeauswahlen,
   * - Abhängigkeiten,
   * - Rücknahmeregeln bei Umwahlen.
   */
  automationPackage?: AutomationPackage;
};

export type ProficiencyChoice = {
  id: RuleId; type: ProficiencyType; options: string[] | "all"; choose: number; allowDuplicates?: boolean;
};
export type ClassProficiencySet = {
  savingThrows: AbilityId[];
  skills: { choose: number; options: SkillId[] | "all" };
  weapons: WeaponCategoryId[]; armor: ArmorCategoryId[];
  tools?: RuleId[]; toolChoices?: ProficiencyChoice[];
};
export type MulticlassGrantedProficiencies = {
  skills?: { choose: number; options: SkillId[] };
  weapons?: WeaponCategoryId[]; armor?: ArmorCategoryId[]; tools?: RuleId[]; toolChoices?: ProficiencyChoice[];
};

export type EquipmentOption = {
  id: RuleId; label: string;
  items: Array<{ equipmentId: RuleId; quantity: number }>;
  choices?: RuleChoice[];
  currency?: { gold?: number; silver?: number; copper?: number };
};
export type StartingEquipmentRules = { packages: EquipmentOption[]; wealthOption?: { amount?: number; formula?: DiceExpression } };

export type ClassResourceValue = number | DiceExpression | NumericFormula | null;
export type ClassResourceProgression = { resourceId: RuleId; valuesByClassLevel: Record<number, ClassResourceValue> };
export type ClassProgressionColumn = {
  id: RuleId; label: string; valueType: "number" | "die" | "distance" | "spell-slots" | "text";
  valuesByClassLevel: Record<number, number | string | number[] | null>;
};
export type FeatureReplacement = {
  timing: "class-level-gained" | "long-rest" | "short-rest" | "short-or-long-rest";
  replaceableChoiceId: RuleId; replacementSource: ChoiceSource; maximumReplacements?: number;
};
export type ClassFeatureGrant = { featureId: RuleId; classLevel: number; choices?: RuleChoice[]; replacements?: FeatureReplacement[] };
export type ClassLevel = {
  level: number; proficiencyBonus: number; featureGrants: ClassFeatureGrant[];
  subclassFeatureIds?: RuleId[]; resourceValues?: Record<RuleId, ClassResourceValue>;
  progressionValues?: Record<RuleId, number | string | number[] | null>;
};

export type SpellPreparationMode =
  | "none" | "prepared-from-class-list" | "prepared-from-spellbook" | "prepared-fixed" | "pact-magic";
export type SpellReplacementTiming = "class-level-gained" | "long-rest" | "short-rest" | "never";
export type SpellSlotProgression = "none" | "full-caster" | "half-caster" | "third-caster" | "pact-magic" | "custom";
export type SpellcastingProgression = {
  type: SpellSlotProgression; unlockClassLevel: number; ability?: AbilityId; spellListId?: RuleId;
  preparation: SpellPreparationMode;
  focusOptions?: Array<"arcane-focus" | "druidic-focus" | "holy-symbol" | "musical-instrument" | "spellbook" | "component-pouch" | "weapon" | "custom">;
  cantripsByClassLevel?: Record<number, number>;
  preparedSpellsByClassLevel?: Record<number, number>;
  spellsKnownByClassLevel?: Record<number, number>;
  spellSlotsByClassLevel?: Record<number, number[]>;
  pactSlotLevelByClassLevel?: Record<number, number>;
  replacementTiming?: SpellReplacementTiming;
  alwaysPreparedSpellIds?: RuleId[];
  classLevelSpellGrants?: Array<{ classLevel: number; spellIds: RuleId[]; alwaysPrepared: boolean; countsAgainstPreparedLimit: boolean }>;
  ritualCasting?: { enabled: boolean; requiresPreparedSpell?: boolean; requiresSpellbook?: boolean };
  spellbook?: { enabled: boolean; startingSpellCount: number; additionalSpellsPerClassLevel: number; copyRules?: { hoursPerSpellLevel: number; goldPerSpellLevel: number } };
  mysticArcanum?: Array<{ classLevel: number; spellLevel: number; choose: number; usesPerLongRest: number }>;
};

export type SubclassSpellGrant = { classLevel: number; spellIds: RuleId[]; alwaysPrepared: boolean; countsAgainstPreparedLimit: boolean };
export type CharacterSubclass = {
  id: RuleId; classId: ClassId; text: LocalizedText; source: RuleSource; unlockClassLevel: number;
  features: RuleFeature[]; featureGrants: ClassFeatureGrant[];
  spellGrants?: SubclassSpellGrant[]; spellcastingOverride?: Partial<SpellcastingProgression>; tags?: string[];
};
export type ClassChoiceProgression = {
  choiceId: RuleId; grants: Array<{ classLevel: number; choose: number }>;
  replacementTiming?: FeatureReplacement["timing"]; uniqueSelections?: boolean;
};
export type CharacterClass = {
  schemaVersion?: number;
  rulesVersion?: string;
  selectionRulesVersion?: number;
  id: ClassId; text: LocalizedText; source: RuleSource; primaryAbilities: AbilityId[];
  multiclassPrerequisite?: RuleCondition; hitDie: 6 | 8 | 10 | 12;
  startingProficiencies: ClassProficiencySet;
  multiclassGrantedProficiencies: MulticlassGrantedProficiencies;
  startingEquipment: StartingEquipmentRules;
  features: RuleFeature[]; levels: ClassLevel[];
  progressionColumns?: ClassProgressionColumn[];
  resourceProgressions?: ClassResourceProgression[];
  choiceProgressions?: ClassChoiceProgression[];
  subclassLevel: number; subclasses: CharacterSubclass[];
  spellcasting: SpellcastingProgression; tags?: string[];
};

export type CurrencyId = "cp" | "sp" | "ep" | "gp" | "pp";
export type Money = Partial<Record<CurrencyId, number>>;
export type Weight = { value: number; unit: "gram" | "kilogram" };
export type EquipmentCategory =
  | "weapon" | "armor" | "shield" | "tool" | "adventuring-gear"
  | "ammunition" | "container" | "equipment-pack" | "focus"
  | "mount" | "vehicle" | "trade-good" | "service" | "magic-item";
export type DamageTypeId =
  | "acid" | "bludgeoning" | "cold" | "fire" | "force" | "lightning"
  | "necrotic" | "piercing" | "poison" | "psychic" | "radiant"
  | "slashing" | "thunder";
export type WeaponRangeType = "melee" | "ranged";
export type WeaponPropertyId =
  | "ammunition" | "finesse" | "heavy" | "light" | "loading"
  | "reach" | "thrown" | "two-handed" | "versatile";
export type WeaponMasteryId =
  | "cleave" | "graze" | "nick" | "push" | "sap" | "slow" | "topple" | "vex";

export type CurrencyDefinition = {
  id: CurrencyId;
  name: string;
  abbreviation: string;
  goldValue: number;
};

export type EquipmentBase = {
  id: RuleId;
  text: LocalizedText;
  source: RuleSource;
  category: EquipmentCategory;
  cost?: Money;
  weight?: Weight;
  tags?: string[];
};

export type WeaponProperty = {
  id: WeaponPropertyId;
  text: LocalizedText;
};
export type WeaponMastery = {
  id: WeaponMasteryId;
  text: LocalizedText;
};
export type Weapon = EquipmentBase & {
  category: "weapon";
  weaponCategory: WeaponCategoryId;
  rangeType: WeaponRangeType;
  damage: DiceExpression;
  damageType: DamageTypeId;
  properties: Array<{
    id: WeaponPropertyId;
    range?: { normal: Distance; long: Distance; ammunitionId?: RuleId };
    versatileDamage?: DiceExpression;
  }>;
  mastery: WeaponMasteryId;
};

export type ArmorClassFormula = {
  base?: number;
  shieldBonus?: number;
  dexterityModifier?: { enabled: boolean; maximum?: number };
};
export type Armor = EquipmentBase & {
  category: "armor" | "shield";
  armorCategory: ArmorCategoryId;
  armorClass: ArmorClassFormula;
  minimumStrength?: number;
  stealthDisadvantage?: boolean;
  donTime: { value: number; unit: "action" | "minute" };
  doffTime: { value: number; unit: "action" | "minute" };
};

export type ToolUse = {
  label: string;
  ability: AbilityId;
  difficultyClass: number;
  description?: string;
};
export type ToolVariant = {
  id: RuleId;
  name: string;
  cost?: Money;
  weight?: Weight;
  separateProficiency: boolean;
};
export type Tool = EquipmentBase & {
  category: "tool";
  toolCategory: "artisan" | "gaming-set" | "musical-instrument" | "other";
  abilities: AbilityId[];
  uses: ToolUse[];
  craftableEquipmentIds?: RuleId[];
  variants?: ToolVariant[];
};

export type EquipmentAction = {
  id: RuleId;
  text: LocalizedText;
  activation: ActivationType;
  prerequisite?: RuleCondition;
  save?: { ability: AbilityId; difficultyClass: number | NumericFormula };
  check?: { ability: AbilityId; skillId?: SkillId; difficultyClass: number };
  effects?: RuleEffect[];
  uses?: { maximum: number | NumericFormula; consumedPerUse: number };
};
export type AdventuringGear = EquipmentBase & {
  category: "adventuring-gear" | "ammunition" | "container" | "focus" | "trade-good" | "magic-item";
  actions?: EquipmentAction[];
  capacity?: { weight?: Weight; volumeLiters?: number; itemCount?: number };
  ammunition?: { quantityPerPurchase: number; containerId?: RuleId; compatibleWeaponIds?: RuleId[] };
  focusType?: "arcane" | "druidic" | "holy-symbol";
  magical?: boolean;
  attunement?: { required: boolean; prerequisite?: RuleCondition };
};

export type EquipmentPack = EquipmentBase & {
  category: "equipment-pack";
  contents: Array<{ equipmentId: RuleId; quantity: number }>;
};
export type Mount = EquipmentBase & {
  category: "mount";
  carryingCapacity: Weight;
  speed?: Distance;
  creatureId?: RuleId;
};
export type Vehicle = EquipmentBase & {
  category: "vehicle";
  vehicleType: "land" | "water" | "air";
  speed?: { distance: Distance; per: "hour" };
  crew?: number;
  passengers?: number;
  cargoTons?: number;
  armorClass?: number;
  hitPoints?: number;
  damageThreshold?: number;
};
export type Service = EquipmentBase & {
  category: "service";
  billingUnit: "day" | "night" | "mile" | "1.6-kilometers" | "casting" | "meal" | "other";
};
export type Equipment = Weapon | Armor | Tool | AdventuringGear | EquipmentPack | Mount | Vehicle | Service;

export type CraftingRecipe = {
  id: RuleId;
  resultEquipmentId: RuleId;
  resultQuantity: number;
  requiredToolIds: RuleId[];
  requiredProficiency?: ProficiencyChoice;
  materialCost: Money;
  workTime: { value: number; unit: "hour" | "day" };
  spellId?: RuleId;
  spellLevel?: number;
};
export type AttunementRules = {
  defaultMaximumItems: number;
  attunementTime: RestType;
  identificationTime?: RestType;
};
export type EquipmentDatabase = {
  schemaVersion: number;
  rulesVersion: string;
  currencies: CurrencyDefinition[];
  weaponProperties: WeaponProperty[];
  weaponMasteries: WeaponMastery[];
  equipment: Equipment[];
  craftingRecipes: CraftingRecipe[];
  attunementRules: AttunementRules;
};

export type Species = {
  id: RuleId; text: LocalizedText; source: RuleSource; creatureType: CreatureTypeId;
  sizes: SizeId[]; defaultSize?: SizeId; walkingSpeed: Distance;
  features: RuleFeature[]; choices?: RuleChoice[]; variants?: SpeciesVariant[]; tags?: string[];
};
export type SpeciesVariant = {
  id: RuleId; speciesId: RuleId; text: LocalizedText; replacesFeatureIds?: RuleId[];
  features: RuleFeature[]; choices?: RuleChoice[];
};
export type BackgroundAbilityOptions = {
  abilities: AbilityId[];
  distributions: Array<{ amounts: number[]; distinctAbilitiesRequired: boolean }>;
  maximumScore: number;
};
export type CharacterBackground = {
  id: RuleId; text: LocalizedText; source: RuleSource; abilityOptions: BackgroundAbilityOptions;
  originFeatId: RuleId; skillProficiencies: SkillId[];
  toolProficiency: { mode: "fixed"; toolId: RuleId } | { mode: "choice"; options: RuleId[]; choose: number };
  equipmentOptions: EquipmentOption[]; alternativeGold?: number; features?: RuleFeature[]; tags?: string[];
};
export type RepeatRule = { allowed: boolean; maximumUses?: number; uniqueChoiceIds?: RuleId[] };
export type Feat = {
  id: RuleId; text: LocalizedText; source: RuleSource; category: FeatCategory;
  repeat: RepeatRule; prerequisite?: RuleCondition; choices?: RuleChoice[];
  effects?: RuleEffect[]; features?: RuleFeature[]; tags?: string[];
};
export type Skill = { id: SkillId; name: string; ability: AbilityId; description?: string };
export type Language = { id: RuleId; name: string; category: "common" | "rare"; parentLanguageId?: RuleId };
export type ProgressionRules = {
  version: string; minimumLevel: number; maximumLevel: number;
  proficiencyBonusByLevel: Record<number, number>; experienceByLevel?: Record<number, number>;
  abilityScoreGeneration: {
    standardArray: number[];
    rolling: { diceCount: number; dieSize: number; keepHighest: number; repetitions: number };
    pointBuy: { budget: number; minimumScore: number; maximumScore: number; costs: Record<number, number> };
  };
};
export type RuleDatabase = {
  schemaVersion: number; rulesVersion: string;
  classes: CharacterClass[]; species: Species[]; backgrounds: CharacterBackground[];
  feats: Feat[]; skills: Skill[]; languages: Language[]; equipment: EquipmentDatabase; progression: ProgressionRules;
};
export type CharacterClassSelection = {
  classId: ClassId; level: number; subclassId?: RuleId; isStartingClass: boolean;
  choices: Record<RuleId, RuleId[]>;
};
export type CharacterSelections = {
  name: string; classSelections: CharacterClassSelection[];
  speciesId?: RuleId; speciesVariantId?: RuleId; backgroundId?: RuleId;
  baseAbilityScores?: AbilityScores; backgroundAbilityIncreases?: Partial<AbilityScores>;
  featIds: RuleId[]; selectedSkills: SkillId[]; selectedTools: RuleId[];
  selectedLanguages: RuleId[]; selectedEquipmentOptions: RuleId[];
  selectedSpells: RuleId[]; choices: Record<RuleId, RuleId[]>;
};
export type CalculatedCharacter = {
  totalLevel: number; proficiencyBonus: number; finalAbilityScores: AbilityScores;
  abilityModifiers: AbilityScores; savingThrowProficiencies: AbilityId[];
  skillProficiencies: SkillId[]; expertise: SkillId[];
  armorClass?: number; maximumHitPoints?: number; initiativeModifier?: number;
  passivePerception?: number; walkingSpeed?: Distance; spellSaveDc?: number; spellAttackBonus?: number;
};
