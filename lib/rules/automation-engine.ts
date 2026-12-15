import type {
  ActionGrantEffect,
  Activation,
  AutomationEffect,
  AutomationPackage,
  FollowUpChoice,
  Formula,
  GrantEffect,
  ModifierEffect,
  Predicate,
  ResourceDefinition,
  ResourceEffect,
  RestoreTiming,
  TargetSpec,
  UsageScope,
} from "../automation/automation-schema";

export type AutomationContext = Record<string, unknown>;
export type ActiveAutomationSelection = { sourceSelectionId: string; package: AutomationPackage };
export type ResolvedModifier = { id: string; sourceId: string; sourceSelectionId?: string; stat: string; operation: ModifierEffect["operation"]; value: number; bonusType?: ModifierEffect["bonusType"]; priority: number };
export type ResolvedGrant = { id: string; sourceId: string; sourceSelectionId?: string; grantType: GrantEffect["grantType"]; referenceId: string; countsAgainstLimit: boolean };
export type ResolvedAction = { id: string; sourceId: string; sourceSelectionId?: string; actionId: string; action: Activation; effects: AutomationEffect[] };
export type ResolvedResource = { id: string; sourceId: string; sourceSelectionId?: string; label: string; maximum: number; current: number; restore: ResourceDefinition["restore"] };
export type ResolvedFollowUpChoice = { id: string; sourceId: string; sourceSelectionId?: string; choice: FollowUpChoice };
export type PendingAutomationEffect = { sourceId: string; sourceSelectionId?: string; effect: AutomationEffect };
export type AutomationState = { activeSourceIds: string[]; activeSelectionIds: string[]; modifiers: ResolvedModifier[]; grants: ResolvedGrant[]; actions: ResolvedAction[]; resources: ResolvedResource[]; followUpChoices: ResolvedFollowUpChoice[]; pendingEffects: PendingAutomationEffect[]; validationErrors: string[] };

export type RollMode = "normal" | "advantage" | "disadvantage";
export type RuntimeCondition = { id: string; sourceId: string; expiresOn?: string; suppressed?: boolean };
export type RuntimeEntity = {
  id: string;
  hitPoints: { current: number; maximum: number; temporary: number };
  position?: { x: number; y: number; z?: number };
  movement: Record<string, number>;
  conditions: RuntimeCondition[];
  defenses: { resistances: string[]; immunities: string[]; vulnerabilities: string[]; conditionImmunities: string[] };
  stats: Record<string, number>;
  flags: Record<string, unknown>;
};
export type RuntimeResource = ResolvedResource;
export type RuntimeUsageScope = Exclude<UsageScope, "never">;
export type RuntimeUsage = { key: string; scope: RuntimeUsageScope; targetId?: string };
export type RuntimeEvent = {
  type: string;
  actorId: string;
  targetIds?: string[];
  data?: Record<string, unknown>;
};
export type RuntimeLogEntry = { event: string; sourceId?: string; effectId?: string; actorId: string; targetIds: string[]; message: string; amount?: number };
export type AutomationRuntime = {
  entities: Record<string, RuntimeEntity>;
  resources: RuntimeResource[];
  usage: RuntimeUsage[];
  round: number;
  turn: number;
  activeEntityId?: string;
  log: RuntimeLogEntry[];
};
export type ExecuteOptions = { targetIds?: string[]; choices?: Record<string, string | string[]>; roll?: (dice: string) => number };
export type ExecutionResult = { success: boolean; runtime: AutomationRuntime; messages: string[]; errors: string[] };

export function createEmptyAutomationState(): AutomationState { return { activeSourceIds: [], activeSelectionIds: [], modifiers: [], grants: [], actions: [], resources: [], followUpChoices: [], pendingEffects: [], validationErrors: [] }; }
export function createAutomationRuntime(state: AutomationState, entities: RuntimeEntity[]): AutomationRuntime {
  return { entities: Object.fromEntries(entities.map(entity => [entity.id, clone(entity)])), resources: clone(state.resources), usage: [], round: 1, turn: 1, log: [] };
}
function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
export function getPathValue(context: AutomationContext, path: string): unknown {
  if (!path.trim()) return undefined;
  return path.split(".").reduce<unknown>((current, key) => current && typeof current === "object" ? (current as Record<string, unknown>)[key] : undefined, context);
}
function setPathValue(target: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split(".").filter(Boolean); if (!keys.length) return;
  let cursor = target;
  for (const key of keys.slice(0, -1)) { const next = cursor[key]; cursor[key] = next && typeof next === "object" ? next : {}; cursor = cursor[key] as Record<string, unknown>; }
  cursor[keys[keys.length - 1]] = value;
}
function finite(value: unknown): number { const result = typeof value === "number" ? value : Number(value); return Number.isFinite(result) ? result : 0; }
export function resolveFormula(formula: Formula, context: AutomationContext): number {
  if (typeof formula === "number") return Number.isFinite(formula) ? formula : 0;
  const expression = formula.trim(); if (!expression) return 0;
  const direct = getPathValue(context, expression); if (direct !== undefined) return finite(direct);
  const tokens = expression.match(/[A-Za-z_][A-Za-z0-9_.]*|\d+(?:\.\d+)?|[()+\-*/]/g) ?? [];
  let index = 0;
  const factor = (): number => { const token = tokens[index++]; if (!token) return 0; if (token === "-") return -factor(); if (token === "+") return factor(); if (token === "(") { const value = expressionParser(); if (tokens[index] === ")") index++; return value; } return /^\d/.test(token) ? finite(token) : finite(getPathValue(context, token)); };
  const term = (): number => { let value = factor(); while (tokens[index] === "*" || tokens[index] === "/") { const op = tokens[index++]; const right = factor(); value = op === "*" ? value * right : right === 0 ? 0 : value / right; } return value; };
  const expressionParser = (): number => { let value = term(); while (tokens[index] === "+" || tokens[index] === "-") { const op = tokens[index++]; const right = term(); value = op === "+" ? value + right : value - right; } return value; };
  const result = expressionParser(); return Number.isFinite(result) ? result : 0;
}
export function evaluatePredicate(predicate: Predicate | undefined, context: AutomationContext): boolean {
  if (!predicate) return true;
  if ("all" in predicate) return predicate.all.every(item => evaluatePredicate(item, context));
  if ("any" in predicate) return predicate.any.some(item => evaluatePredicate(item, context));
  if ("not" in predicate) return !evaluatePredicate(predicate.not, context);
  const actual = getPathValue(context, predicate.path); const expected = predicate.value;
  switch (predicate.operator) {
    case "eq": return actual === expected; case "neq": return actual !== expected;
    case "gt": return finite(actual) > finite(expected); case "gte": return finite(actual) >= finite(expected);
    case "lt": return finite(actual) < finite(expected); case "lte": return finite(actual) <= finite(expected);
    case "contains": return Array.isArray(actual) ? actual.includes(expected) : typeof actual === "string" && actual.includes(String(expected ?? ""));
    case "not-contains": return Array.isArray(actual) ? !actual.includes(expected) : typeof actual !== "string" || !actual.includes(String(expected ?? ""));
    case "exists": return actual !== undefined && actual !== null;
  }
}
function sourceContext(pkg: AutomationPackage, context: AutomationContext): AutomationContext { return { ...context, source: pkg.source }; }
function resolveResourceDefinition(resource: ResourceDefinition, pkg: AutomationPackage, context: AutomationContext, state: AutomationState): void {
  const maximum = Math.max(resource.minimum ?? 0, resolveFormula(resource.max, context)); const initial = resource.initial === undefined ? maximum : resolveFormula(resource.initial, context);
  state.resources.push({ id: resource.id, sourceId: pkg.source.sourceId, sourceSelectionId: pkg.source.sourceSelectionId, label: resource.label, maximum, current: Math.min(maximum, Math.max(0, initial)), restore: resource.restore });
}
function resourceOperation(effect: ResourceEffect, pkg: AutomationPackage, context: AutomationContext, state: AutomationState): void {
  const resource = state.resources.find(item => item.id === effect.resourceId); if (!resource) { state.validationErrors.push(`Ressource "${effect.resourceId}" wurde für "${effect.id}" nicht gefunden.`); return; }
  const value = Math.max(0, resolveFormula(effect.value, context));
  if (effect.operation === "spend") resource.current = Math.max(0, resource.current - value);
  if (effect.operation === "restore") resource.current = Math.min(resource.maximum, resource.current + value);
  if (effect.operation === "set-max") { resource.maximum = value; resource.current = Math.min(resource.current, value); }
  if (effect.operation === "add-max") resource.maximum += value;
}
function resolveEffect(effect: AutomationEffect, pkg: AutomationPackage, context: AutomationContext, state: AutomationState): void {
  if (effect.when && !evaluatePredicate(effect.when, context)) return;
  const common = { sourceId: pkg.source.sourceId, sourceSelectionId: pkg.source.sourceSelectionId };
  if (effect.type === "modifier") { state.modifiers.push({ ...common, id: effect.id, stat: effect.stat, operation: effect.operation, value: resolveFormula(effect.value, context), bonusType: effect.bonusType, priority: effect.priority ?? 0 }); return; }
  if (effect.type === "grant") { state.grants.push({ ...common, id: effect.id, grantType: effect.grantType, referenceId: effect.referenceId, countsAgainstLimit: effect.countsAgainstLimit ?? false }); return; }
  if (effect.type === "action-grant") { state.actions.push({ ...common, id: effect.id, actionId: effect.actionId, action: effect.action, effects: effect.nestedEffects }); return; }
  if (effect.type === "resource") { resourceOperation(effect, pkg, context, state); return; }
  state.pendingEffects.push({ ...common, effect });
}
function dependenciesAreValid(pkg: AutomationPackage, active: Set<string>): boolean { return (pkg.dependencies ?? []).every(dep => dep.type === "requires" ? active.has(dep.sourceId) : dep.type === "cascade-remove" || !active.has(dep.sourceId)); }
export function rebuildAutomationState(selections: ActiveAutomationSelection[], context: AutomationContext): AutomationState {
  const state = createEmptyAutomationState(); const active = new Set(selections.map(item => item.package.source.sourceId));
  for (const selection of selections) {
    const pkg = clone(selection.package); pkg.source.sourceSelectionId = selection.sourceSelectionId; const local = sourceContext(pkg, context);
    if (!evaluatePredicate(pkg.prerequisites, local)) { state.validationErrors.push(`Voraussetzungen für Quelle "${pkg.source.sourceId}" sind nicht erfüllt.`); continue; }
    if (!dependenciesAreValid(pkg, active)) { state.validationErrors.push(`Abhängigkeiten für Quelle "${pkg.source.sourceId}" sind nicht erfüllt.`); continue; }
    state.activeSourceIds.push(pkg.source.sourceId); state.activeSelectionIds.push(selection.sourceSelectionId);
    for (const resource of pkg.resources ?? []) resolveResourceDefinition(resource, pkg, local, state);
    for (const effect of pkg.effects) resolveEffect(effect, pkg, local, state);
    for (const choice of pkg.followUpChoices ?? []) state.followUpChoices.push({ id: choice.id, sourceId: pkg.source.sourceId, sourceSelectionId: pkg.source.sourceSelectionId, choice });
  }
  state.modifiers.sort((a, b) => a.priority - b.priority); return state;
}
export function removeSelectionAndRebuild(selections: ActiveAutomationSelection[], sourceSelectionId: string, context: AutomationContext) { const remaining = selections.filter(item => item.sourceSelectionId !== sourceSelectionId); return { selections: remaining, state: rebuildAutomationState(remaining, context) }; }
export function calculateModifiedValue(baseValue: number, stat: string, state: AutomationState): number {
  let value = baseValue; for (const mod of state.modifiers.filter(item => item.stat === stat).sort((a,b) => a.priority-b.priority)) { if (mod.operation === "set") value=mod.value; else if (mod.operation === "minimum") value=Math.max(value,mod.value); else if (mod.operation === "maximum") value=Math.min(value,mod.value); else if (mod.operation === "add") value+=mod.value; else if (mod.operation === "subtract") value-=mod.value; else value*=mod.value; } return Number.isFinite(value) ? value : baseValue;
}
export function restoreResources(state: AutomationState, timing: RestoreTiming, context: AutomationContext): AutomationState { const next=clone(state); for (const resource of next.resources) for (const rule of resource.restore) if (rule.timing===timing) resource.current=Math.min(resource.maximum,resource.current+Math.max(0,resolveFormula(rule.amount,context))); return next; }

function runtimeContext(base: AutomationContext, runtime: AutomationRuntime, actorId: string, targetId?: string, event?: RuntimeEvent): AutomationContext { return { ...base, runtime, actor: runtime.entities[actorId], target: targetId ? runtime.entities[targetId] : undefined, event: event?.data ?? {}, round: runtime.round, turn: runtime.turn }; }
function targetsFor(effect: AutomationEffect, activation: Activation | undefined, actorId: string, options: ExecuteOptions, runtime: AutomationRuntime): string[] {
  const spec = effect.appliesTo ?? activation?.target; if (!spec || spec.type === "self") return [actorId];
  return (options.targetIds ?? []).filter(id => Boolean(runtime.entities[id]));
}
function isUsed(runtime: AutomationRuntime, key: string, oncePer: RuntimeUsageScope, targetId?: string): boolean { return runtime.usage.some(item => item.key===key && item.scope===oncePer && (oncePer!=="target" || item.targetId===targetId)); }
function markUsed(runtime: AutomationRuntime, key: string, scope: RuntimeUsageScope, targetId?: string): void { runtime.usage.push({key,scope,targetId}); }
function diceRoll(dice: string, roller?: (dice: string) => number): number { if (roller) return roller(dice); const match=/^(\d+)d(\d+)([+-]\d+)?$/i.exec(dice.trim()); if (!match) return finite(dice); let total=finite(match[3]); for(let i=0;i<Number(match[1]);i++) total+=Math.floor(Math.random()*Number(match[2]))+1; return total; }
function applyDamage(target: RuntimeEntity, amount: number, type: string): number { let value=Math.max(0,amount); if(target.defenses.immunities.includes(type)) value=0; else { if(target.defenses.resistances.includes(type)) value=Math.floor(value/2); if(target.defenses.vulnerabilities.includes(type)) value*=2; } const adjusted=value; const absorbed=Math.min(target.hitPoints.temporary,value); target.hitPoints.temporary-=absorbed; value-=absorbed; target.hitPoints.current=Math.max(0,target.hitPoints.current-value); return adjusted; }
function applyHealing(target: RuntimeEntity, amount: number, temporary: boolean): number { const value=Math.max(0,amount); if(temporary){target.hitPoints.temporary=Math.max(target.hitPoints.temporary,value);return value;} const before=target.hitPoints.current; target.hitPoints.current=Math.min(target.hitPoints.maximum,before+value); return target.hitPoints.current-before; }
function validateTargetSpec(spec: TargetSpec | undefined, actorId: string, targetIds: string[], context: AutomationContext): string[] { if(!spec) return []; const expected=spec.count===undefined?undefined:resolveFormula(spec.count,context); if(expected!==undefined&&targetIds.length!==expected)return [`Es müssen genau ${expected} Ziele gewählt werden.`]; if(spec.type==="self"&&!(targetIds.length===1&&targetIds[0]===actorId))return ["Diese Aktion zielt nur auf den Ausführenden."]; return []; }

function executeEffects(effects: AutomationEffect[], sourceId: string, actorId: string, activation: Activation | undefined, runtime: AutomationRuntime, base: AutomationContext, options: ExecuteOptions, event?: RuntimeEvent): string[] {
  const errors:string[]=[];
  for(const effect of effects){
    const candidateTargets=targetsFor(effect,activation,actorId,options,runtime); const local=runtimeContext(base,runtime,actorId,candidateTargets[0],event); if(effect.when&&!evaluatePredicate(effect.when,local))continue;
    for(const targetId of candidateTargets){ const target=runtime.entities[targetId]; if(!target)continue; const ctx=runtimeContext(base,runtime,actorId,targetId,event);
      if(effect.type==="damage"){ const amount=(effect.dice?diceRoll(String(effect.dice),options.roll):0)+(effect.flat?resolveFormula(effect.flat,ctx):0); const dealt=applyDamage(target,amount,effect.damageType); runtime.log.push({event:event?.type??"action",sourceId,effectId:effect.id,actorId,targetIds:[targetId],message:`${dealt} ${effect.damageType}-Schaden`,amount:dealt}); }
      else if(effect.type==="healing"){ const amount=(effect.dice?diceRoll(String(effect.dice),options.roll):0)+(effect.flat?resolveFormula(effect.flat,ctx):0); const healed=applyHealing(target,amount,effect.temporaryHitPoints??false); runtime.log.push({event:event?.type??"action",sourceId,effectId:effect.id,actorId,targetIds:[targetId],message:`${healed} ${effect.temporaryHitPoints?"temporäre Trefferpunkte":"Heilung"}`,amount:healed}); }
      else if(effect.type==="defense"){ const list=effect.defense==="resistance"?target.defenses.resistances:effect.defense==="immunity"?target.defenses.immunities:effect.defense==="vulnerability"?target.defenses.vulnerabilities:effect.defense==="condition-immunity"?target.defenses.conditionImmunities:undefined; if(list&&!list.includes(effect.value))list.push(effect.value); }
      else if(effect.type==="condition"){ if(effect.operation==="apply"&&!target.defenses.conditionImmunities.includes(effect.conditionId)&&!target.conditions.some(c=>c.id===effect.conditionId))target.conditions.push({id:effect.conditionId,sourceId}); if(effect.operation==="remove")target.conditions=target.conditions.filter(c=>c.id!==effect.conditionId); if(effect.operation==="suppress")target.conditions=target.conditions.map(c=>c.id===effect.conditionId?{...c,suppressed:true}:c); }
      else if(effect.type==="movement"){ const value=resolveFormula(effect.value,ctx); if(effect.movement==="teleport"){ const destination=event?.data?.destination; if(destination&&typeof destination==="object")target.position=clone(destination as RuntimeEntity["position"]); else errors.push(`Für ${effect.id} fehlt ein Teleport-Ziel.`); } else { const old=target.movement[effect.movement]??0; target.movement[effect.movement]=effect.operation==="set"?value:effect.operation==="multiply"?old*value:old+value; } }
      else if(effect.type==="resource"){ const resource=runtime.resources.find(r=>r.id===effect.resourceId); if(!resource){errors.push(`Ressource ${effect.resourceId} fehlt.`);continue;} const value=Math.max(0,resolveFormula(effect.value,ctx)); if(effect.operation==="spend"){if(resource.current<value){errors.push(`Nicht genug ${resource.label}.`);continue;}resource.current-=value;} if(effect.operation==="restore")resource.current=Math.min(resource.maximum,resource.current+value); if(effect.operation==="set-max"){resource.maximum=value;resource.current=Math.min(resource.current,value);} if(effect.operation==="add-max")resource.maximum+=value; }
      else if(effect.type==="replace-value")setPathValue(target as unknown as Record<string,unknown>,effect.path,resolveFormula(effect.value,ctx));
      else if(effect.type==="modifier"){ const current=finite(getPathValue(target as unknown as AutomationContext,effect.stat)); const value=resolveFormula(effect.value,ctx); const next=effect.operation==="set"?value:effect.operation==="add"?current+value:effect.operation==="subtract"?current-value:effect.operation==="multiply"?current*value:effect.operation==="minimum"?Math.max(current,value):Math.min(current,value); setPathValue(target as unknown as Record<string,unknown>,effect.stat,next); }
      else if(effect.type==="roll"){ target.flags[`roll:${effect.roll}`]={mode:effect.mode,value:effect.value===undefined?undefined:resolveFormula(effect.value,ctx),sourceId,effectId:effect.id}; }
      else if(effect.type==="grant"){ target.flags[`grant:${effect.grantType}:${effect.referenceId}`]=true; }
      else if(effect.type==="choice"){ const answer=options.choices?.[effect.choiceId]; if(answer===undefined)errors.push(`Auswahl ${effect.choiceId} fehlt.`); else target.flags[`choice:${effect.choiceId}`]=answer; }
      else if(effect.type==="action-grant"){ target.flags[`action:${effect.actionId}`]={sourceId,effect}; }
      else if(effect.type==="triggered"){ /* Registered statically and executed by dispatchAutomationEvent. */ }
    }
  }
  return errors;
}

export function executeAutomationAction(state: AutomationState, runtime: AutomationRuntime, actionId: string, actorId: string, context: AutomationContext, options: ExecuteOptions={}): ExecutionResult {
  const next=clone(runtime); const action=state.actions.find(item=>item.actionId===actionId); const errors:string[]=[]; const messages:string[]=[];
  if(!action)return {success:false,runtime:next,messages,errors:[`Aktion ${actionId} wurde nicht gefunden.`]}; if(!next.entities[actorId])return {success:false,runtime:next,messages,errors:[`Akteur ${actorId} wurde nicht gefunden.`]};
  const local=runtimeContext(context,next,actorId,options.targetIds?.[0]); errors.push(...validateTargetSpec(action.action.target,actorId,options.targetIds??(action.action.target?.type==="self"?[actorId]:[]),local));
  for(const cost of action.action.resourceCosts??[]){const resource=next.resources.find(r=>r.id===cost.resourceId);const amount=resolveFormula(cost.amount,local);if(!resource||resource.current<amount)errors.push(`Nicht genug Ressource ${cost.resourceId}.`);} if(errors.length)return {success:false,runtime:next,messages,errors};
  for(const cost of action.action.resourceCosts??[]){const resource=next.resources.find(r=>r.id===cost.resourceId)!;resource.current-=resolveFormula(cost.amount,local);}
  errors.push(...executeEffects(action.effects,action.sourceId,actorId,action.action,next,context,options)); if(!errors.length)messages.push(`Aktion ${actionId} ausgeführt.`); return {success:errors.length===0,runtime:next,messages,errors};
}

export function dispatchAutomationEvent(state: AutomationState, runtime: AutomationRuntime, event: RuntimeEvent, context: AutomationContext, options: ExecuteOptions={}): ExecutionResult {
  const next=clone(runtime); const errors:string[]=[]; const messages:string[]=[]; const triggers=state.pendingEffects.filter(item=>item.effect.type==="triggered"&&item.effect.event===event.type);
  for(const item of triggers){ const effect=item.effect; if(effect.type!=="triggered")continue; const scope=effect.oncePer; const targetId=event.targetIds?.[0]; const key=`${item.sourceId}:${effect.id}`; if(scope&&scope!=="never"&&isUsed(next,key,scope,targetId))continue; const localOptions={...options,targetIds:event.targetIds??options.targetIds}; errors.push(...executeEffects(effect.nestedEffects,item.sourceId,event.actorId,undefined,next,context,localOptions,event)); if(scope&&scope!=="never"&&!errors.length)markUsed(next,key,scope,targetId); }
  if(event.type==="turn-start"){next.turn++;next.usage=next.usage.filter(item=>item.scope!=="turn");}
  if(event.type==="round-start"){next.round++;next.usage=next.usage.filter(item=>item.scope!=="round"&&item.scope!=="turn");}
  if(event.type==="short-rest")next.usage=next.usage.filter(item=>item.scope!=="short-rest"&&item.scope!=="turn"&&item.scope!=="round");
  if(event.type==="long-rest")next.usage=[];
  if(!errors.length)messages.push(`Ereignis ${event.type} verarbeitet.`); return {success:errors.length===0,runtime:next,messages,errors};
}

export function restoreRuntimeResources(runtime: AutomationRuntime, timing: RestoreTiming, context: AutomationContext): AutomationRuntime { const next=clone(runtime); for(const resource of next.resources)for(const rule of resource.restore)if(rule.timing===timing)resource.current=Math.min(resource.maximum,resource.current+Math.max(0,resolveFormula(rule.amount,{...context,runtime:next}))); return next; }
export function clearRuntimeSource(runtime: AutomationRuntime, sourceId: string): AutomationRuntime { const next=clone(runtime); next.resources=next.resources.filter(item=>item.sourceId!==sourceId); next.usage=next.usage.filter(item=>!item.key.startsWith(`${sourceId}:`)); for(const entity of Object.values(next.entities)){entity.conditions=entity.conditions.filter(item=>item.sourceId!==sourceId); for(const key of Object.keys(entity.flags))if((entity.flags[key] as {sourceId?:string})?.sourceId===sourceId)delete entity.flags[key];} return next; }
