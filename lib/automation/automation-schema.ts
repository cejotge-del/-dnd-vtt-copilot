export type Ability =
  | "strength"
  | "dexterity"
  | "constitution"
  | "intelligence"
  | "wisdom"
  | "charisma";

export type ActionEconomy =
  | "action"
  | "bonus-action"
  | "reaction"
  | "free"
  | "passive"
  | "special";

export type RestoreTiming =
  | "short-rest"
  | "long-rest"
  | "turn-start"
  | "turn-end"
  | "initiative"
  | "manual"
  | "never";

export type SourceKind =
  | "class-feature"
  | "subclass-feature"
  | "feat"
  | "invocation"
  | "spell"
  | "item"
  | "condition"
  | "choice";

export type Formula = number | string;
export type DistanceUnit = "feet" | "meters" | "squares";
export type CreatureRelation = "self" | "ally" | "enemy" | "neutral" | "any";

export interface AutomationPackage {
  schemaVersion: "1.0.0";
  source: EffectSource;
  prerequisites?: Predicate;
  activation?: Activation;
  duration?: Duration;
  effects: AutomationEffect[];
  followUpChoices?: FollowUpChoice[];
  resources?: ResourceDefinition[];
  dependencies?: Dependency[];
  stacking?: StackingRule;
  removal: RemovalPolicy;
}

export interface EffectSource {
  sourceKind: SourceKind;
  sourceId: string;
  sourceSelectionId?: string;
  classId?: string;
  subclassId?: string;
  grantedAtClassLevel?: number;
}

export interface Activation {
  economy: ActionEconomy;
  trigger?: string;
  reactionWindow?: string;
  target?: TargetSpec;
  resourceCosts?: ResourceCost[];
  requiresConcentration?: boolean;
  requirements?: Predicate;
  oncePer?: UsageScope;
}

export interface Duration {
  type:
    | "instant"
    | "rounds"
    | "minutes"
    | "hours"
    | "until-rest"
    | "until-trigger"
    | "permanent"
    | "while-source-active";
  value?: Formula;
  endsOn?: string[];
  expiresAt?: "turn-start" | "turn-end" | "round-start" | "round-end";
  expiresFor?: "source" | "target";
}

export interface TargetSpec {
  type:
    | "self"
    | "creature"
    | "ally"
    | "enemy"
    | "object"
    | "area"
    | "weapon"
    | "spell"
    | "choice-result";
  count?: Formula;
  minimumCount?: Formula;
  maximumCount?: Formula;
  range?: Formula;
  rangeUnit?: DistanceUnit;
  relation?: CreatureRelation;
  requiresSight?: boolean;
  requiresHearing?: boolean;
  willingOnly?: boolean;
  excludesSelf?: boolean;
  area?: AreaSpec;
  filters?: Predicate;
}

export interface AreaSpec {
  shape: "emanation" | "cone" | "cube" | "cylinder" | "line" | "sphere";
  size: Formula;
  unit?: DistanceUnit;
  origin: "self" | "point" | "target";
}

export type AutomationEffect =
  | ModifierEffect
  | GrantEffect
  | RollEffect
  | DamageEffect
  | HealingEffect
  | DefenseEffect
  | ConditionEffect
  | MovementEffect
  | ActionGrantEffect
  | ResourceEffect
  | TriggeredEffect
  | ChoiceEffect
  | ReplaceValueEffect
  | FlagEffect
  | ForcedMovementEffect
  | TeleportEffect;

interface EffectBase {
  id: string;
  type: string;
  appliesTo?: TargetSpec;
  when?: Predicate;
  priority?: number;
  tags?: string[];
  duration?: Duration;
  removeOn?: string[];
}

export interface ModifierEffect extends EffectBase {
  type: "modifier";
  stat: string;
  operation: "add" | "subtract" | "multiply" | "set" | "minimum" | "maximum";
  value: Formula;
  bonusType?: "untyped" | "proficiency" | "expertise" | "ability" | "circumstance";
}

export interface GrantEffect extends EffectBase {
  type: "grant";
  grantType:
    | "proficiency"
    | "expertise"
    | "language"
    | "spell"
    | "cantrip"
    | "feat"
    | "feature"
    | "sense"
    | "weapon-mastery";
  referenceId: string;
  countsAgainstLimit?: boolean;
}

export interface RollEffect extends EffectBase {
  type: "roll";
  roll: string;
  mode:
    | "advantage"
    | "disadvantage"
    | "bonus-die"
    | "penalty-die"
    | "reroll"
    | "minimum-roll";
  value?: Formula;
  useNewResult?: boolean;
}

export interface DamageEffect extends EffectBase {
  type: "damage";
  damageType: string;
  dice?: Formula;
  flat?: Formula;
  scaling?: ScalingRule[];
  save?: SaveSpec;
  critical?: "double-dice" | "normal" | "never";
}

export interface HealingEffect extends EffectBase {
  type: "healing";
  dice?: Formula;
  flat?: Formula;
  temporaryHitPoints?: boolean;
  scaling?: ScalingRule[];
}

export interface DefenseEffect extends EffectBase {
  type: "defense";
  defense:
    | "resistance"
    | "immunity"
    | "vulnerability"
    | "condition-immunity"
    | "save-advantage";
  value: string;
}

export interface ConditionEffect extends EffectBase {
  type: "condition";
  conditionId: string;
  operation: "apply" | "remove" | "suppress";
  save?: SaveSpec;
  repeatSave?: RepeatSaveSpec;
}

export interface MovementEffect extends EffectBase {
  type: "movement";
  movement: "walk" | "fly" | "swim" | "climb" | "burrow" | "teleport";
  operation: "add" | "set" | "multiply";
  value: Formula;
}

export interface ForcedMovementEffect extends EffectBase {
  type: "forced-movement";
  direction: "toward-source" | "away-from-source" | "chosen";
  distance: Formula;
  unit?: DistanceUnit;
  provokeOpportunityAttacks?: boolean;
}

export interface TeleportEffect extends EffectBase {
  type: "teleport";
  distance: Formula;
  unit?: DistanceUnit;
  destination: "visible-space" | "adjacent-to-source" | "chosen-space";
  carryTargets?: TargetSpec;
}

export interface ActionGrantEffect extends EffectBase {
  type: "action-grant";
  actionId: string;
  action: Activation;
  nestedEffects: AutomationEffect[];
}

export interface ResourceEffect extends EffectBase {
  type: "resource";
  resourceId: string;
  operation: "spend" | "restore" | "set-max" | "add-max";
  value: Formula;
}

export type UsageScope =
  | "turn"
  | "round"
  | "short-rest"
  | "long-rest"
  | "target"
  | "rage"
  | "combat"
  | "never";

export interface TriggeredEffect extends EffectBase {
  type: "triggered";
  event: string;
  oncePer?: UsageScope;
  nestedEffects: AutomationEffect[];
  optional?: boolean;
}

export interface ChoiceEffect extends EffectBase {
  type: "choice";
  choiceId: string;
}

export interface ReplaceValueEffect extends EffectBase {
  type: "replace-value";
  path: string;
  value: Formula;
}

export interface FlagEffect extends EffectBase {
  type: "flag";
  key: string;
  operation: "set" | "remove";
  value?: unknown;
}

export interface ResourceDefinition {
  id: string;
  label: string;
  max: Formula;
  initial?: Formula;
  restore: { timing: RestoreTiming; amount: Formula }[];
  minimum?: number;
}

export interface ResourceCost {
  resourceId: string;
  amount: Formula;
}

export interface SaveSpec {
  ability: Ability;
  dc: Formula;
  onSuccess: "none" | "half" | "ends" | "partial";
  onFailure?: "full" | "apply" | "continue";
}

export interface RepeatSaveSpec {
  timing: "turn-start" | "turn-end" | "source-turn-start" | "source-turn-end";
  ability?: Ability;
  dc?: Formula;
  onSuccess: "ends" | "suppresses";
}

export interface ScalingRule {
  when: Predicate;
  dice?: Formula;
  flat?: Formula;
}

export interface FollowUpChoice {
  id: string;
  label: string;
  choose: Formula;
  source: {
    type: "fixed-options" | "reference-query";
    options?: ChoiceOption[];
    referenceType?: string;
    filters?: Predicate;
  };
  required: boolean;
  uniqueSelections?: boolean;
  grantedBySourceSelectionId: true;
  replaceOn?: RestoreTiming | "level-up";
}

export interface ChoiceOption {
  id: string;
  label: string;
  prerequisites?: Predicate;
  automation?: AutomationPackage;
}

export interface Dependency {
  type: "requires" | "excludes" | "invalidates-with" | "cascade-remove";
  sourceId: string;
}

export interface StackingRule {
  mode: "stack" | "highest" | "lowest" | "replace" | "unique-by-source" | "unique-by-type";
  key?: string;
}

export interface RemovalPolicy {
  mode: "rebuild-derived-state";
  cascadeBy: "sourceSelectionId";
  removeFollowUpChoices: true;
  removeGrantedEffects: true;
  refundSpentBuildResources?: boolean;
}

export type Predicate =
  | { all: Predicate[] }
  | { any: Predicate[] }
  | { not: Predicate }
  | {
      path: string;
      operator:
        | "eq"
        | "neq"
        | "gt"
        | "gte"
        | "lt"
        | "lte"
        | "contains"
        | "not-contains"
        | "exists";
      value?: unknown;
    };

export type CombatEventName =
  | "combat-start"
  | "combat-end"
  | "initiative"
  | "round-start"
  | "round-end"
  | "turn-start"
  | "turn-end"
  | "attack-declared"
  | "attack-hit"
  | "attack-missed"
  | "damage-before"
  | "damage-taken"
  | "healing-received"
  | "saving-throw-before"
  | "saving-throw-failed"
  | "saving-throw-succeeded"
  | "hit-points-zero"
  | "condition-applied"
  | "condition-removed"
  | "movement-start"
  | "movement-end"
  | "rage-start"
  | "rage-end"
  | "short-rest"
  | "long-rest";
