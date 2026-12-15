"use server";
import {revalidatePath} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {ABILITIES,MASTERY_WEAPONS,SUBCLASSES,masteryCount,mod} from '@/lib/rules/barbarian-builder';
import {featEligible} from '@/lib/rules/level-feats';
export async function levelUpBarbarian(id:string,expectedLevel:number,choices:{subclassId?:string;weaponMasteries?:string[];ability?:string;secondAbility?:string;asiMode?:'single'|'split'|'feat';featId?:string;hpGain:number}){
 const db=await createClient();const {data:auth}=await db.auth.getClaims();const owner=auth?.claims?.sub;
 if(typeof owner!=='string')throw new Error('Bitte anmelden.');
 const {data:row,error}=await db.from('characters').select('*').eq('id',id).eq('owner_id',owner).single();
 if(error||!row)throw new Error('Charakter nicht gefunden.');
 const current=Number(row.level);if(current!==expectedLevel||current<1||current>=20)throw new Error('Stufe hat sich geändert oder Maximum erreicht.');
 const data=row.character_data as Record<string,unknown>;
 if(data.classId!=='barbarian'&&row.class_summary!=='Barbar')throw new Error('Level-Up derzeit nur für Barbaren.');
 const next=current+1;
 const scores={...(data.abilityScores as Record<string,number>??{})};
 const bonuses={...(data.abilityScoreIncreases as Record<string,number>??{})};
 if(next===3&&!Object.keys(SUBCLASSES).includes(choices.subclassId??''))throw new Error('Unterklasse auswählen.');
 const earnedFeat=[4,8,12,16].includes(next)&&choices.asiMode==='feat';
 const featIds=Array.isArray(data.feats)?(data.feats as string[]):[];
 if([4,8,12,16].includes(next)){
  if(earnedFeat){if(!choices.featId||!featEligible(choices.featId,next)||featIds.includes(choices.featId))throw new Error('Talent nicht erlaubt oder bereits gewählt.');}
  else {const selected=choices.asiMode==='split'?[choices.ability,choices.secondAbility]:[choices.ability,choices.ability];
   if(selected.some(a=>!a||!ABILITIES.includes(a as typeof ABILITIES[number])))throw new Error('Attribute auswählen.');
   if(choices.asiMode==='split'&&selected[0]===selected[1])throw new Error('Zwei unterschiedliche Attribute wählen.');
   for(const a of selected){const key=a!;if((scores[key]??10)+(bonuses[key]??0)>=20)throw new Error('Attribut bereits bei 20.');bonuses[key]=(bonuses[key]??0)+1;}
  }
 }
 const oldMasteries=Array.isArray(data.weaponMasteries)?data.weaponMasteries as string[]:[];
 const count=masteryCount(next);
 const weapons=choices.weaponMasteries??oldMasteries;
 if(weapons.length!==count||new Set(weapons).size!==weapons.length||weapons.some(w=>!MASTERY_WEAPONS.includes(w as typeof MASTERY_WEAPONS[number])))throw new Error('Waffenmeisterungen vollständig auswählen.');
 if(!Number.isInteger(choices.hpGain)||choices.hpGain<1||choices.hpGain>12)throw new Error('Ungültiger TP-Würfel.');
 const con=mod((scores.constitution??10)+(data.backgroundBonuses&&typeof data.backgroundBonuses==='object'?Number((data.backgroundBonuses as Record<string,number>).constitution??0):0)+(bonuses.constitution??0));
 const hpIncrease=Math.max(1,choices.hpGain+con);
 const oldCon=mod((scores.constitution??10)+Number((data.backgroundBonuses as Record<string,number>|undefined)?.constitution??0)+Number((data.abilityScoreIncreases as Record<string,number>|undefined)?.constitution??0));
 const retroCon=(con-oldCon)*current;
 const toughBonus=earnedFeat&&choices.featId==='tough'?2*next:featIds.includes('tough')?2:0;
 const previousMax=Number(data.hpMax??(12+mod((scores.constitution??10)+Number((data.backgroundBonuses as Record<string,number>|undefined)?.constitution??0))+(current-1)*(7+mod((scores.constitution??10)+Number((data.backgroundBonuses as Record<string,number>|undefined)?.constitution??0)))));
 const previousCurrent=Number(data.hpCurrent??previousMax);
 const newData={...data,subclassId:next===3?choices.subclassId:data.subclassId,weaponMasteries:weapons,abilityScoreIncreases:bonuses,feats:earnedFeat?[...featIds,choices.featId]:featIds,hpMax:previousMax>0?previousMax+hpIncrease+retroCon+toughBonus:undefined,hpCurrent:previousMax>0?Math.max(0,previousCurrent)+hpIncrease+retroCon+toughBonus:data.hpCurrent,levelUpHistory:[...(Array.isArray(data.levelUpHistory)?data.levelUpHistory:[]),{level:next,hpGain:choices.hpGain,hpIncrease,ability:choices.ability??null,secondAbility:choices.secondAbility??null,asiMode:choices.asiMode??null,featId:earnedFeat?choices.featId??null:null}]};
 const {data:updated,error:updateError}=await db.from('characters').update({level:next,character_data:newData}).eq('id',id).eq('owner_id',owner).eq('level',current).select('id').maybeSingle();
 if(updateError||!updated)throw new Error('Level-Up konnte nicht gespeichert werden.');
 revalidatePath('/characters/'+id);revalidatePath('/characters');
}
