import {
  dispatchAutomationEvent,
  restoreRuntimeResources,
  type AutomationContext,
  type AutomationRuntime,
  type AutomationState,
  type ExecuteOptions,
  type ExecutionResult,
  type RuntimeEvent,
} from "./automation-engine";

export type RageExtensionReason =
  | "attack-roll"
  | "forced-saving-throw"
  | "bonus-action";

export type CombatDurationState = {
  currentTurn: number;
  round: number;
  activeCombatantId?: string;
  rage: {
    active: boolean;
    startedAtTurn: number | null;
    expiresAtTurn: number | null;
    maximumEndTurn: number | null;
    persistent: boolean;
  };
  equipment: { wearingHeavyArmor: boolean };
  conditions: { incapacitated: boolean; unconscious: boolean };
};

export type CombatDurationResult = {
  success: boolean;
  state: CombatDurationState;
  message: string;
};

export type CombatEngineState = {
  duration: CombatDurationState;
  automation: AutomationRuntime;
  initiativeOrder: string[];
  initiativeIndex: number;
  started: boolean;
};

export type CombatEngineResult = {
  success: boolean;
  state: CombatEngineState;
  messages: string[];
  errors: string[];
};

const MAX_RAGE_ROUNDS = 100;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function rageIsInterrupted(state: CombatDurationState): boolean {
  return (
    state.equipment.wearingHeavyArmor ||
    state.conditions.unconscious ||
    (!state.rage.persistent && state.conditions.incapacitated)
  );
}

export function createCombatDurationState(
  barbarianLevel: number,
): CombatDurationState {
  return {
    currentTurn: 1,
    round: 1,
    rage: {
      active: false,
      startedAtTurn: null,
      expiresAtTurn: null,
      maximumEndTurn: null,
      persistent: barbarianLevel >= 15,
    },
    equipment: { wearingHeavyArmor: false },
    conditions: { incapacitated: false, unconscious: false },
  };
}

export function beginRageDuration(
  state: CombatDurationState,
): CombatDurationResult {
  const next = clone(state);
  if (next.rage.active) {
    return { success: false, state: next, message: "Kampfrausch ist bereits aktiv." };
  }
  if (
    next.equipment.wearingHeavyArmor ||
    next.conditions.incapacitated ||
    next.conditions.unconscious
  ) {
    return { success: false, state: next, message: "Kampfrausch kann nicht beginnen." };
  }
  next.rage.active = true;
  next.rage.startedAtTurn = next.currentTurn;
  next.rage.maximumEndTurn = next.currentTurn + MAX_RAGE_ROUNDS - 1;
  next.rage.expiresAtTurn = next.rage.persistent
    ? next.rage.maximumEndTurn
    : next.currentTurn + 1;
  return { success: true, state: next, message: "Kampfrauschdauer gestartet." };
}

export function extendRageDuration(
  state: CombatDurationState,
  reason: RageExtensionReason,
): CombatDurationResult {
  const next = clone(state);
  if (!next.rage.active) {
    return { success: false, state: next, message: "Kampfrausch ist nicht aktiv." };
  }
  if (rageIsInterrupted(next)) {
    return {
      success: false,
      state: expireRage(next),
      message: "Kampfrausch wurde durch einen Zustand beendet.",
    };
  }
  if (next.rage.maximumEndTurn === null || next.rage.expiresAtTurn === null) {
    return { success: false, state: next, message: "Kampfrauschdauer ist ungültig." };
  }
  if (next.rage.persistent) {
    return {
      success: true,
      state: next,
      message: "Anhaltender Kampfrausch benötigt keine Verlängerung.",
    };
  }
  next.rage.expiresAtTurn = Math.min(
    next.currentTurn + 1,
    next.rage.maximumEndTurn,
  );
  return {
    success: true,
    state: next,
    message: `Kampfrausch wurde durch ${reason} verlängert.`,
  };
}

export function expireRage(state: CombatDurationState): CombatDurationState {
  const next = clone(state);
  next.rage.active = false;
  next.rage.startedAtTurn = null;
  next.rage.expiresAtTurn = null;
  next.rage.maximumEndTurn = null;
  return next;
}

export function endCombatTurn(
  state: CombatDurationState,
): CombatDurationResult {
  let next = clone(state);
  if (next.rage.active) {
    const expired =
      next.rage.expiresAtTurn !== null &&
      next.currentTurn >= next.rage.expiresAtTurn;
    const maximumReached =
      next.rage.maximumEndTurn !== null &&
      next.currentTurn >= next.rage.maximumEndTurn;
    if (rageIsInterrupted(next) || expired || maximumReached) {
      next = expireRage(next);
    }
  }
  next.currentTurn += 1;
  return {
    success: true,
    state: next,
    message: next.rage.active
      ? "Neuer Zug. Kampfrausch bleibt aktiv."
      : "Neuer Zug. Kampfrausch ist nicht aktiv.",
  };
}

export function checkRageInterruption(
  state: CombatDurationState,
): CombatDurationState {
  return state.rage.active && rageIsInterrupted(state)
    ? expireRage(state)
    : clone(state);
}

export function synchronizeRageConditions(
  state: CombatDurationState,
  automation: AutomationRuntime,
  actorId: string,
): CombatDurationState {
  const next = clone(state);
  const actor = automation.entities[actorId];
  if (!actor) return next;
  next.conditions.incapacitated = actor.conditions.some(
    condition => condition.id === "incapacitated" && !condition.suppressed,
  );
  next.conditions.unconscious = actor.conditions.some(
    condition => condition.id === "unconscious" && !condition.suppressed,
  );
  next.equipment.wearingHeavyArmor = actor.flags.wearingHeavyArmor === true;
  return checkRageInterruption(next);
}

export function createCombatEngineState(
  duration: CombatDurationState,
  automation: AutomationRuntime,
  initiativeOrder: string[],
): CombatEngineState {
  const unique = [...new Set(initiativeOrder)].filter(
    id => Boolean(automation.entities[id]),
  );
  return {
    duration: clone(duration),
    automation: clone(automation),
    initiativeOrder: unique,
    initiativeIndex: 0,
    started: false,
  };
}

function combineExecution(
  state: CombatEngineState,
  execution: ExecutionResult,
  messages: string[],
): CombatEngineResult {
  return {
    success: execution.success,
    state: { ...state, automation: execution.runtime },
    messages: [...messages, ...execution.messages],
    errors: execution.errors,
  };
}

export function emitCombatEvent(
  combat: CombatEngineState,
  automationState: AutomationState,
  event: RuntimeEvent,
  context: AutomationContext,
  options: ExecuteOptions = {},
): CombatEngineResult {
  const next = clone(combat);
  const execution = dispatchAutomationEvent(
    automationState,
    next.automation,
    event,
    context,
    options,
  );
  next.automation = execution.runtime;
  next.duration = synchronizeRageConditions(
    next.duration,
    next.automation,
    event.actorId,
  );
  return {
    success: execution.success,
    state: next,
    messages: execution.messages,
    errors: execution.errors,
  };
}

export function startCombat(
  combat: CombatEngineState,
  automationState: AutomationState,
  context: AutomationContext,
): CombatEngineResult {
  const next = clone(combat);
  if (next.started) {
    return {
      success: false,
      state: next,
      messages: [],
      errors: ["Der Kampf läuft bereits."],
    };
  }
  const actorId = next.initiativeOrder[0];
  if (!actorId) {
    return {
      success: false,
      state: next,
      messages: [],
      errors: ["Die Initiative-Reihenfolge ist leer."],
    };
  }
  next.started = true;
  next.initiativeIndex = 0;
  next.duration.activeCombatantId = actorId;
  next.automation.activeEntityId = actorId;
  next.automation = restoreRuntimeResources(next.automation, "initiative", context);
  const initiative = dispatchAutomationEvent(
    automationState,
    next.automation,
    { type: "initiative", actorId },
    context,
  );
  next.automation = initiative.runtime;
  if (!initiative.success) return combineExecution(next, initiative, []);
  const turnStart = dispatchAutomationEvent(
    automationState,
    next.automation,
    { type: "turn-start", actorId },
    context,
  );
  next.automation = turnStart.runtime;
  return combineExecution(next, turnStart, ["Kampf begonnen."]);
}

export function advanceCombatTurn(
  combat: CombatEngineState,
  automationState: AutomationState,
  context: AutomationContext,
): CombatEngineResult {
  const next = clone(combat);
  if (!next.started || next.initiativeOrder.length === 0) {
    return {
      success: false,
      state: next,
      messages: [],
      errors: ["Es läuft kein Kampf."],
    };
  }
  const currentActorId = next.initiativeOrder[next.initiativeIndex];
  const turnEnd = dispatchAutomationEvent(
    automationState,
    next.automation,
    { type: "turn-end", actorId: currentActorId },
    context,
  );
  if (!turnEnd.success) return combineExecution(next, turnEnd, []);
  next.automation = restoreRuntimeResources(turnEnd.runtime, "turn-end", context);
  const durationResult = endCombatTurn(next.duration);
  next.duration = durationResult.state;
  next.initiativeIndex += 1;
  let newRound = false;
  if (next.initiativeIndex >= next.initiativeOrder.length) {
    next.initiativeIndex = 0;
    next.duration.round += 1;
    newRound = true;
  }
  const actorId = next.initiativeOrder[next.initiativeIndex];
  next.duration.activeCombatantId = actorId;
  next.automation.activeEntityId = actorId;
  if (newRound) {
    const roundStart = dispatchAutomationEvent(
      automationState,
      next.automation,
      { type: "round-start", actorId },
      context,
    );
    if (!roundStart.success) return combineExecution(next, roundStart, []);
    next.automation = roundStart.runtime;
  }
  next.automation = restoreRuntimeResources(next.automation, "turn-start", context);
  const turnStart = dispatchAutomationEvent(
    automationState,
    next.automation,
    { type: "turn-start", actorId },
    context,
  );
  next.automation = turnStart.runtime;
  next.duration = synchronizeRageConditions(
    next.duration,
    next.automation,
    actorId,
  );
  return combineExecution(next, turnStart, [durationResult.message]);
}

export function endCombat(
  combat: CombatEngineState,
  automationState: AutomationState,
  context: AutomationContext,
): CombatEngineResult {
  const next = clone(combat);
  if (!next.started) {
    return { success: true, state: next, messages: ["Kein aktiver Kampf."], errors: [] };
  }
  const actorId = next.duration.activeCombatantId ?? next.initiativeOrder[0];
  const execution = actorId
    ? dispatchAutomationEvent(
        automationState,
        next.automation,
        { type: "combat-end", actorId },
        context,
      )
    : { success: true, runtime: next.automation, messages: [], errors: [] };
  next.automation = execution.runtime;
  next.started = false;
  next.duration.activeCombatantId = undefined;
  next.automation.activeEntityId = undefined;
  next.duration = expireRage(next.duration);
  return combineExecution(next, execution, ["Kampf beendet."]);
}

export function takeShortRest(
  combat: CombatEngineState,
  automationState: AutomationState,
  actorId: string,
  context: AutomationContext,
): CombatEngineResult {
  const next = clone(combat);
  next.automation = restoreRuntimeResources(next.automation, "short-rest", context);
  const execution = dispatchAutomationEvent(
    automationState,
    next.automation,
    { type: "short-rest", actorId },
    context,
  );
  next.automation = execution.runtime;
  return combineExecution(next, execution, ["Kurze Rast abgeschlossen."]);
}

export function takeLongRest(
  combat: CombatEngineState,
  automationState: AutomationState,
  actorId: string,
  context: AutomationContext,
): CombatEngineResult {
  const next = clone(combat);
  next.automation = restoreRuntimeResources(next.automation, "long-rest", context);
  const execution = dispatchAutomationEvent(
    automationState,
    next.automation,
    { type: "long-rest", actorId },
    context,
  );
  next.automation = execution.runtime;
  next.duration = expireRage(next.duration);
  return combineExecution(next, execution, ["Lange Rast abgeschlossen."]);
}
