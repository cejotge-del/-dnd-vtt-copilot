import type {Build, Ability} from './barbarian-builder';
import {proficiency,mod} from './barbarian-builder';
export type OriginRule={abilities:Ability[];skills:[string,string];tool:string;feat:string;package:string[]};
const A=(abilities:Ability[],skills:[string,string],tool:string,feat:string,pack:string[]):OriginRule=>({abilities,skills,tool,feat,package:pack});
export const ORIGIN_RULES:Record<string,OriginRule>={
'Adeliger':A(['strength','intelligence','charisma'],['Geschichte','Überzeugen'],'Spielset','Begabt',['Spielset','Feine Kleidung','Parfüm','29 GM']),
'Akolyth':A(['intelligence','wisdom','charisma'],['Motiv erkennen','Religion'],'Kalligrafenwerkzeug','Eingeweihter der Magie (Kleriker)',['Kalligrafenwerkzeug','Gebetbuch','Heiliges Symbol','10 Blatt Pergament','Robe','8 GM']),
'Bauer':A(['strength','constitution','wisdom'],['Mit Tieren umgehen','Naturkunde'],'Schreinerwerkzeug','Zäh',['Sichel','Schreinerwerkzeug','Heilerausrüstung','Eisentopf','Schaufel','Reisekleidung','30 GM']),
'Einsiedler':A(['constitution','wisdom','charisma'],['Heilkunde','Religion'],'Kräuterkundeausrüstung','Heiler',['Kampfstab','Kräuterkundeausrüstung','Schlafsack','Philosophiebuch','Lampe','3 Flaschen Öl','Reisekleidung','16 GM']),
'Händler':A(['constitution','intelligence','charisma'],['Mit Tieren umgehen','Überzeugen'],'Navigationswerkzeug','Glückspilz',['Navigationswerkzeug','2 Beutel','Reisekleidung','22 GM']),
'Handwerker':A(['strength','dexterity','intelligence'],['Nachforschungen','Überzeugen'],'Handwerkszeug','Handwerker',['Handwerkszeug','2 Beutel','Reisekleidung','32 GM']),
'Krimineller':A(['dexterity','constitution','intelligence'],['Fingerfertigkeit','Heimlichkeit'],'Diebeswerkzeug','Wachsam',['2 Dolche','Diebeswerkzeug','Brechstange','2 Beutel','Reisekleidung','16 GM']),
'Reisender':A(['dexterity','wisdom','charisma'],['Motiv erkennen','Heimlichkeit'],'Diebeswerkzeug','Glückspilz',['2 Dolche','Diebeswerkzeug','Spielset','Schlafsack','2 Beutel','Reisekleidung','16 GM']),
'Scharlatan':A(['dexterity','constitution','charisma'],['Täuschen','Fingerfertigkeit'],'Fälscherwerkzeug','Begabt',['Fälscherwerkzeug','Verkleidungsset','Feine Kleidung','15 GM']),
'Schreiber':A(['dexterity','intelligence','wisdom'],['Nachforschungen','Wahrnehmung'],'Kalligrafenwerkzeug','Begabt',['Kalligrafenwerkzeug','Feine Kleidung','Pergament','Schreibfeder','23 GM']),
'Seemann':A(['strength','dexterity','wisdom'],['Akrobatik','Wahrnehmung'],'Navigationswerkzeug','Kneipenschläger',['Navigationswerkzeug','Seil','Reisekleidung','20 GM']),
'Soldat':A(['strength','dexterity','constitution'],['Athletik','Einschüchtern'],'Spielset','Wilder Angreifer',['Speer','Kurzbogen','20 Pfeile','Spielset','Heilerausrüstung','Köcher','Reisekleidung','14 GM']),
'Unterhaltungskünstler':A(['strength','dexterity','charisma'],['Akrobatik','Auftreten'],'Musikinstrument','Musiker',['Musikinstrument','2 Kostüme','Spiegel','Reisekleidung','11 GM']),
'Wache':A(['strength','intelligence','wisdom'],['Athletik','Wahrnehmung'],'Spielset','Wachsam',['Spielset','Handschellen','Laterne','Reisekleidung','12 GM']),
'Wegfinder':A(['dexterity','constitution','wisdom'],['Heimlichkeit','Überlebenskunst'],'Kartografenwerkzeug','Eingeweihter der Magie (Druide)',['Kurzbogen','20 Pfeile','Kartografenwerkzeug','Schlafsack','Köcher','Zelt','Reisekleidung','3 GM']),
'Weiser':A(['constitution','intelligence','wisdom'],['Arkane Kunde','Geschichte'],'Kalligrafenwerkzeug','Eingeweihter der Magie (Magier)',['Kampfstab','Kalligrafenwerkzeug','Geschichtsbuch','8 Blatt Pergament','Robe','8 GM'])
};
export type OriginChoices={tool?:string;featSkills?:string[];featTools?:string[];featInstruments?:string[];spellIds?:string[];spellAbility?:Ability;};
export type Granted={source:string;kind:'skill'|'tool'|'feat'|'action'|'resource'|'spell'|'effect';id:string;value?:number|string};
export function resolveOrigin(build:Build,choices:OriginChoices={}):{grants:Granted[];errors:string[];hpBonus:number;initiativeBonus:number}{
 const rule=ORIGIN_RULES[build.backgroundId];if(!rule)return {grants:[],errors:['Unbekannter Hintergrund'],hpBonus:0,initiativeBonus:0};
 const errors:string[]=[];const grants:Granted[]=[];
 const add=(source:string,kind:Granted['kind'],id:string,value?:number|string)=>grants.push({source,kind,id,value});
 rule.skills.forEach(s=>add('background:'+build.backgroundId,'skill',s));
 const chosen=choices.tool??'';
 if(['Spielset','Musikinstrument','Handwerkszeug'].includes(rule.tool)){
  if(!chosen)errors.push('Werkzeug für Hintergrund auswählen');else add('background:'+build.backgroundId,'tool',chosen);
 }else add('background:'+build.backgroundId,'tool',rule.tool);
 const feats=[rule.feat,...build.feats.filter(x=>x!==rule.feat)];
 for(const feat of feats){const source='feat:'+feat;add(source,'feat',feat);
  if(feat==='Zäh')add(source,'effect','hp-per-level',2);
  else if(feat==='Wachsam'){add(source,'effect','initiative-proficiency',proficiency(build.level));add(source,'action','initiative-swap');}
  else if(feat==='Glückspilz'){add(source,'resource','luck-points',proficiency(build.level));add(source,'action','luck-advantage');add(source,'action','luck-attack-disadvantage');}
  else if(feat==='Heiler'){add(source,'action','combat-healer');add(source,'effect','reroll-healing-ones');}
  else if(feat==='Wilder Angreifer')add(source,'effect','savage-attacker-once-per-turn');
  else if(feat==='Kneipenschläger'||feat==='Raufbold'){add(source,'effect','unarmed-damage','1d4');add(source,'effect','improvised-weapon-proficiency');add(source,'action','unarmed-push');}
  else if(feat==='Handwerker'){add(source,'effect','nonmagical-purchase-discount',20);add(source,'action','quick-crafting');for(const t of choices.featTools??[])add(source,'tool',t);if((choices.featTools??[]).length!==3)errors.push('Handwerker: drei Werkzeuge wählen');}
  else if(feat==='Musiker'){add(source,'action','inspiring-song');for(const t of choices.featInstruments??[])add(source,'tool',t);if((choices.featInstruments??[]).length!==3)errors.push('Musiker: drei Instrumente wählen');}
  else if(feat==='Begabt'||feat==='Ausgebildet'){for(const s of choices.featSkills??[])add(source,'skill',s);for(const t of choices.featTools??[])add(source,'tool',t);if((choices.featSkills??[]).length+(choices.featTools??[]).length!==3)errors.push('Begabt: drei Fertigkeiten/Werkzeuge wählen');}
  else if(feat.startsWith('Eingeweihter der Magie')){const spells=choices.spellIds??[];for(const id of spells)add(source,'spell',id);if(spells.length!==3)errors.push('Eingeweihter der Magie: zwei Zaubertricks und einen Grad-1-Zauber wählen');else add(source,'resource','magic-initiate-free-cast',1);}
  else errors.push('Nicht automatisiertes Talent: '+feat);
 }
 return {grants,errors,hpBonus:grants.filter(g=>g.kind==='effect'&&g.id==='hp-per-level').reduce((n,g)=>n+Number(g.value)*build.level,0),initiativeBonus:grants.filter(g=>g.id==='initiative-proficiency').reduce((n,g)=>n+Number(g.value),0)};
}
export function effectiveSkills(build:Build,choices:OriginChoices={}){return [...new Set([...build.skills,...resolveOrigin(build,choices).grants.filter(g=>g.kind==='skill').map(g=>g.id)])];}
export function effectiveTools(build:Build,choices:OriginChoices={}){return [...new Set(resolveOrigin(build,choices).grants.filter(g=>g.kind==='tool').map(g=>g.id))];}
