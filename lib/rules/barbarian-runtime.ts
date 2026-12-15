import { progressionAt, zealotHealingDice, type BarbarianSelections, type BrutalStrikeEffect } from "./barbarian-rules";

export type BarbarianRuntimeState = {
  level: number; selections: BarbarianSelections; rageUses: number; rageActive: boolean;
  rageEndsAtRound: number | null; rageStartedThisTurn: boolean; recklessActive: boolean;
  brutalStrikeUsedThisTurn: boolean; frenzyUsedThisTurn: boolean; divineFuryUsedThisTurn: boolean;
  fanaticalFocusUsedThisRage: boolean; persistentRageUsed: boolean; relentlessRageDC: number;
  zealotHealingDice: number; intimidatingPresenceUsed: boolean; zealousPresenceUsed: boolean;
  rageOfGodsUsed: boolean; worldTreeExtendedTeleportUsed: boolean;
};

export type DerivedBarbarian = {
  rageDamage: number; rageMaximum: number; weaponMasteryCount: number; attacksPerAction: number;
  walkingSpeedBonus: number; unarmoredAC: number; initiativeAdvantage: boolean;
  strengthCheckAdvantage: boolean; strengthSaveAdvantage: boolean; physicalResistance: boolean;
  canCastSpells: boolean; canConcentrate: boolean; strengthScore: number; constitutionScore: number;
  strengthMaximum: number; constitutionMaximum: number;
};

export function createBarbarianState(level: number, selections: BarbarianSelections): BarbarianRuntimeState {
  const p = progressionAt(level);
  return { level, selections, rageUses: p.rages, rageActive: false, rageEndsAtRound: null,
    rageStartedThisTurn: false, recklessActive: false, brutalStrikeUsedThisTurn: false,
    frenzyUsedThisTurn: false, divineFuryUsedThisTurn: false, fanaticalFocusUsedThisRage: false,
    persistentRageUsed: false, relentlessRageDC: 10, zealotHealingDice: zealotHealingDice(level),
    intimidatingPresenceUsed: false, zealousPresenceUsed: false, rageOfGodsUsed: false,
    worldTreeExtendedTeleportUsed: false };
}

export function deriveBarbarian(state: BarbarianRuntimeState, input: { dexterityModifier: number; constitutionModifier: number; strengthScore: number; constitutionScore: number; wearingArmor: boolean; wearingHeavyArmor: boolean }): DerivedBarbarian {
  const p = progressionAt(state.level); const primal = state.level >= 20 ? 4 : 0;
  return { rageDamage: p.rageDamage, rageMaximum: p.rages, weaponMasteryCount: p.masteries,
    attacksPerAction: state.level >= 5 ? 2 : 1, walkingSpeedBonus: state.level >= 5 && !input.wearingHeavyArmor ? 10 : 0,
    unarmoredAC: input.wearingArmor ? 0 : 10 + input.dexterityModifier + input.constitutionModifier,
    initiativeAdvantage: state.level >= 7, strengthCheckAdvantage: state.rageActive,
    strengthSaveAdvantage: state.rageActive, physicalResistance: state.rageActive,
    canCastSpells: !state.rageActive, canConcentrate: !state.rageActive,
    strengthScore: Math.min(25, input.strengthScore + primal), constitutionScore: Math.min(25, input.constitutionScore + primal),
    strengthMaximum: state.level >= 20 ? 25 : 20, constitutionMaximum: state.level >= 20 ? 25 : 20 };
}

export function startRage(state: BarbarianRuntimeState, round: number, wearingHeavyArmor: boolean): boolean {
  if (wearingHeavyArmor || state.rageUses < 1) return false;
  state.rageUses--; state.rageActive = true; state.rageEndsAtRound = round + 1; state.rageStartedThisTurn = true;
  state.fanaticalFocusUsedThisRage = false; state.worldTreeExtendedTeleportUsed = false; return true;
}
export function extendRage(state: BarbarianRuntimeState, round: number): void { if (state.rageActive && state.level < 15) state.rageEndsAtRound = round + 1; }
export function endTurn(state: BarbarianRuntimeState): void { state.rageStartedThisTurn=false; state.brutalStrikeUsedThisTurn=false; state.frenzyUsedThisTurn=false; state.divineFuryUsedThisTurn=false; state.recklessActive=false; }
export function checkRageExpiry(state: BarbarianRuntimeState, round: number, unconscious: boolean, incapacitated: boolean, wearingHeavyArmor: boolean): void {
  const forced = wearingHeavyArmor || (state.level >= 15 ? unconscious : incapacitated);
  if (forced || (state.level < 15 && state.rageEndsAtRound !== null && round > state.rageEndsAtRound)) state.rageActive=false;
}
export function shortRest(state: BarbarianRuntimeState): void { state.rageUses=Math.min(progressionAt(state.level).rages,state.rageUses+1); state.relentlessRageDC=10; }
export function longRest(state: BarbarianRuntimeState): void { const p=progressionAt(state.level); state.rageUses=p.rages; state.relentlessRageDC=10; state.persistentRageUsed=false; state.zealotHealingDice=zealotHealingDice(state.level); state.intimidatingPresenceUsed=false; state.zealousPresenceUsed=false; state.rageOfGodsUsed=false; }
export function onInitiative(state: BarbarianRuntimeState, usePersistentRage: boolean): void { if (state.level>=15 && usePersistentRage && !state.persistentRageUsed) { state.rageUses=progressionAt(state.level).rages; state.persistentRageUsed=true; } }
export function recklessAttack(state: BarbarianRuntimeState): void { if (state.level>=2) state.recklessActive=true; }
export function brutalStrike(state: BarbarianRuntimeState, effects: BrutalStrikeEffect[]): { damageDice: string; effects: BrutalStrikeEffect[] } | null {
  if (state.level<9 || !state.recklessActive || state.brutalStrikeUsedThisTurn) return null;
  const allowed: BrutalStrikeEffect[] = state.level>=13 ? ["forceful","hamstring","sundering","staggering"] : ["forceful","hamstring"];
  const count=state.level>=17?2:1; if (effects.length!==count || new Set(effects).size!==effects.length || effects.some(x=>!allowed.includes(x))) return null;
  state.brutalStrikeUsedThisTurn=true; return { damageDice: state.level>=17?"2d10":"1d10", effects };
}
export function relentlessRage(state: BarbarianRuntimeState, saveTotal: number): number {
  if (state.level<11 || !state.rageActive || saveTotal<state.relentlessRageDC) return 0;
  state.relentlessRageDC+=5; return state.level*2;
}
export function indomitableMight(state: BarbarianRuntimeState, total: number, strengthScore: number): number { return state.level>=18 ? Math.max(total,strengthScore) : total; }
export function berserkerFrenzyDice(state: BarbarianRuntimeState): string | null { if (state.level<3 || state.selections.subclassId!=="path-berserker" || !state.rageActive || !state.recklessActive || state.frenzyUsedThisTurn) return null; state.frenzyUsedThisTurn=true; return `${progressionAt(state.level).rageDamage}d6`; }
export function zealotDivineFury(state: BarbarianRuntimeState): string | null { if (state.level<3 || state.selections.subclassId!=="path-zealot" || !state.rageActive || state.divineFuryUsedThisTurn) return null; state.divineFuryUsedThisTurn=true; return `1d6+${Math.floor(state.level/2)}`; }
