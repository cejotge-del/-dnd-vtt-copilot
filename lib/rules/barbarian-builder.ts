import {resolveOrigin,effectiveSkills,ORIGIN_RULES} from './origin-automation';
export const ABILITIES = ['strength','dexterity','constitution','intelligence','wisdom','charisma'] as const;
export type Ability = typeof ABILITIES[number];
export const SPECIES = ['Mensch','Elf','Zwerg','Halbling','Gnom','Ork','Goliath','Tiefling','Drachenblütiger','Aasimar'] as const;
export const BACKGROUNDS = ['Akolyth','Adeliger','Bauer','Einsiedler','Unterhaltungskünstler','Handwerker','Händler','Krimineller','Scharlatan','Schreiber','Seemann','Soldat','Wache','Reisender','Weiser','Wegfinder'] as const;
export const SUBCLASSES = { 'path-berserker':'Pfad des Berserkers','path-wild-heart':'Pfad des Wilden Herzens','path-world-tree':'Pfad des Weltenbaums','path-zealot':'Pfad des Eiferers' } as const;
export const SKILLS = ['Akrobatik','Arkane Kunde','Athletik','Auftreten','Einschüchtern','Fingerfertigkeit','Geschichte','Heilkunde','Heimlichkeit','Mit Tieren umgehen','Motiv erkennen','Nachforschungen','Naturkunde','Religion','Täuschen','Überlebenskunst','Überzeugen','Wahrnehmung'] as const;
export const BARBARIAN_SKILLS = ['Athletik','Einschüchtern','Mit Tieren umgehen','Naturkunde','Überlebenskunst','Wahrnehmung'] as const;
export const MASTERY_WEAPONS = ['Streitaxt','Großaxt','Zweihänder','Langschwert','Kurzschwert','Dolch','Speer','Wurfspeer','Kriegshammer','Streitkolben','Hellebarde','Glefe','Pike','Kampfstab'] as const;
export type Build = { name:string; level:number; speciesId:string; backgroundId:string; subclassId:string; abilityScores:Record<Ability,number>; backgroundBonuses:Partial<Record<Ability,number>>; skills:string[]; weaponMasteries:string[]; equipment:string[]; feats:string[]; originChoices?:import('./origin-automation').OriginChoices; hpCurrent?:number; rageUsed?:number; hpMethod?:'fixed'|'rolled'; hpRolls?:number[] };
export const mod = (score:number) => Math.floor((score-10)/2);
export const proficiency = (level:number) => 2+Math.floor((level-1)/4);
export const rageMax = (level:number) => level>=17?6:level>=12?5:level>=6?4:level>=3?3:2;
export const rageDamage = (level:number) => level>=16?4:level>=9?3:2;
export const masteryCount = (level:number) => level>=10?4:level>=4?3:2;
export const skillMod:Record<string,Ability> = { 'Akrobatik':'dexterity','Arkane Kunde':'intelligence','Athletik':'strength','Auftreten':'charisma','Einschüchtern':'charisma','Fingerfertigkeit':'dexterity','Geschichte':'intelligence','Heilkunde':'wisdom','Heimlichkeit':'dexterity','Mit Tieren umgehen':'wisdom','Motiv erkennen':'wisdom','Nachforschungen':'intelligence','Naturkunde':'intelligence','Religion':'intelligence','Täuschen':'charisma','Überlebenskunst':'wisdom','Überzeugen':'charisma','Wahrnehmung':'wisdom' };
export function calculate(b:Build) {
 const scores = Object.fromEntries(ABILITIES.map(a=>[a,b.abilityScores[a]+(b.backgroundBonuses[a]??0)])) as Record<Ability,number>;
 const pb=proficiency(b.level), con=mod(scores.constitution), dex=mod(scores.dexterity);
 const gains=b.hpMethod==='rolled' && b.hpRolls?.length===b.level-1 ? b.hpRolls.reduce((sum,n)=>sum+n,0) : (b.level-1)*7;
 const hp=12+con+gains+(b.level-1)*con;
 const ac=10+dex+con;
 const origin=resolveOrigin(b,b.originChoices);
 return { scores, originGrants:origin.grants, modifiers:Object.fromEntries(ABILITIES.map(a=>[a,mod(scores[a])])), proficiency:pb, hpMax:Math.max(b.level,hp+origin.hpBonus), armorClass:ac, initiative:dex+origin.initiativeBonus, speed:9, rageMax:rageMax(b.level), rageDamage:rageDamage(b.level), attacks:b.level>=5?2:1, masteryCount:masteryCount(b.level), skillBonuses:Object.fromEntries(SKILLS.map(s=>[s,mod(scores[skillMod[s]])+(effectiveSkills(b,b.originChoices).includes(s)?pb:0)])) };
}
export function validate(b:Build):string[] {
 const errors:string[]=[];
 if(!b.name.trim()||b.name.length>80) errors.push('Name fehlt oder ist zu lang.');
 if(b.hpMethod==='rolled' && (b.hpRolls?.length!==b.level-1 || b.hpRolls.some(n=>!Number.isInteger(n)||n<1||n>12))) errors.push('Für jede Stufe ab 2 wird ein gültiger W12-Wurf benötigt.');
 if(!Number.isInteger(b.level)||b.level<1||b.level>20) errors.push('Stufe muss 1 bis 20 sein.');
 if(!SPECIES.includes(b.speciesId as typeof SPECIES[number])) errors.push('Ungültige Spezies.');
 if(!BACKGROUNDS.includes(b.backgroundId as typeof BACKGROUNDS[number])) errors.push('Ungültiger Hintergrund.');
 if(b.level>=3 && !(b.subclassId in SUBCLASSES)) errors.push('Unterklasse ab Stufe 3 erforderlich.');
 if(b.level<3 && b.subclassId) errors.push('Unterklasse erst ab Stufe 3.');
 if(ABILITIES.some(a=>!Number.isInteger(b.abilityScores[a])||b.abilityScores[a]<3||b.abilityScores[a]>20)) errors.push('Ungültige Attributswerte.');
 const allowed=ORIGIN_RULES[b.backgroundId]?.abilities??[]; if(ABILITIES.some(a=>!allowed.includes(a)&&(b.backgroundBonuses[a]??0)!==0))errors.push('Attributsboni außerhalb des Hintergrunds.');
 const bonuses=Object.values(b.backgroundBonuses); if(bonuses.some(v=>!Number.isInteger(v)||v<0||v>2)||bonuses.reduce<number>((sum,v)=>sum+(v??0),0)!==3||bonuses.filter(v=>v===2).length>1||bonuses.filter(v=>v===2).length===1&&bonuses.filter(v=>v===1).length!==1||bonuses.filter(v=>v===2).length===0&&bonuses.filter(v=>v===1).length!==3) errors.push('Hintergrundboni müssen +2/+1 oder +1/+1/+1 ergeben.');
 if(ABILITIES.some(a=>b.abilityScores[a]+(b.backgroundBonuses[a]??0)>20)) errors.push('Attribut über 20.');
 if(b.skills.length!==2||new Set(b.skills).size!==2||b.skills.some(s=>!BARBARIAN_SKILLS.includes(s as typeof BARBARIAN_SKILLS[number]))) errors.push('Genau zwei unterschiedliche Barbarenfertigkeiten auswählen.');
 if(b.weaponMasteries.length!==masteryCount(b.level)||new Set(b.weaponMasteries).size!==b.weaponMasteries.length||b.weaponMasteries.some(w=>!MASTERY_WEAPONS.includes(w as typeof MASTERY_WEAPONS[number]))) errors.push('Waffenmeisterungen passen nicht zur Stufe.');
 if(b.equipment.some(x=>typeof x!=='string'||x.length>100)||b.feats.some(x=>typeof x!=='string'||x.length>100)) errors.push('Ungültige Gegenstände oder Talente.');
 return errors;
}
