import {LEVEL_FEATS} from '@/lib/rules/level-feats';
import CharacterWallet from './character-wallet';
import {SKILL_HELP} from '@/lib/rules/skill-help';
import {ABILITIES,SKILLS,skillMod,proficiency,mod,calculate,SUBCLASSES,type Build,type Ability} from '@/lib/rules/barbarian-builder';
import {effectiveSkills,effectiveTools} from '@/lib/rules/origin-automation';
import './character-sheet.css';
import CharacterVitals from './character-vitals';
import EquipmentDetails from './equipment-details';
import WeaponMasteryDetails from './weapon-mastery-details';
import LevelUpButton from './level-up-button';
import {barbarianFeatures,barbarianSubclassFeatures} from '@/lib/rules/barbarian-features-sheet';

type SheetCharacter={id:string;name:string;level:number;species:string|null;class_summary:string|null;character_data:unknown};
const abilityNames:Record<Ability,string>={strength:'Stärke',dexterity:'Geschicklichkeit',constitution:'Konstitution',intelligence:'Intelligenz',wisdom:'Weisheit',charisma:'Charisma'};
const shortNames:Record<Ability,string>={strength:'ST',dexterity:'GE',constitution:'KO',intelligence:'IN',wisdom:'WE',charisma:'CH'};
const sign=(n:number)=>n>=0?`+${n}`:String(n);
const asRecord=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const asStrings=(value:unknown):string[]=>Array.isArray(value)?value.filter((x):x is string=>typeof x==='string'):[];
const num=(value:unknown):number|undefined=>typeof value==='number'&&Number.isFinite(value)?value:undefined;
const text=(value:unknown):string|undefined=>typeof value==='string'&&value.trim()?value:undefined;
function Panel({title,children}:{title:string;children:React.ReactNode}){return <section className="cs-panel"><h2>{title}</h2>{children}</section>}
function Tags({values,empty='Keine Einträge'}:{values:string[];empty?:string}){return values.length?<div className="cs-tags">{[...new Set(values)].map(v=><span key={v}>{v}</span>)}</div>:<p className="cs-muted">{empty}</p>}
function Stat({title,value,sub}:{title:string;value:string|number;sub?:string}){return <div className="cs-stat"><span>{title}</span><strong>{value}</strong>{sub&&<small>{sub}</small>}</div>}
export default function CharacterSheet({character}:{character:SheetCharacter}){
 const data=asRecord(character.character_data);
 const level=num(character.level)??1;
 const base=asRecord(data.abilityScores);
 const bonuses=asRecord(data.backgroundBonuses);
 const increases=asRecord(data.abilityScoreIncreases);
 const scores=Object.fromEntries(ABILITIES.map(a=>[a,num(base[a])===undefined?undefined:(num(base[a])??0)+(num(bonuses[a])??0)+(num(increases[a])??0)])) as Record<Ability,number|undefined>;
 const mods=Object.fromEntries(ABILITIES.map(a=>[a,scores[a]===undefined?undefined:mod(scores[a])])) as Record<Ability,number|undefined>;
 const barbarian=(text(data.classId)==='barbarian'||character.class_summary==='Barbar');
 const build:Build={name:character.name,level,speciesId:text(data.speciesId)??character.species??'',backgroundId:text(data.backgroundId)??'',subclassId:text(data.subclassId)??'',abilityScores:Object.fromEntries(ABILITIES.map(a=>[a,num(base[a])??10])) as Build['abilityScores'],backgroundBonuses:Object.fromEntries(ABILITIES.map(a=>[a,(num(bonuses[a])??0)+(num(increases[a])??0)])) as Build['backgroundBonuses'],skills:asStrings(data.skills),weaponMasteries:asStrings(data.weaponMasteries),equipment:asStrings(data.equipment),feats:asStrings(data.feats),originChoices:asRecord(data.originChoices) as Build['originChoices'],hpMethod:data.hpMethod==='rolled'?'rolled':'fixed',hpRolls:Array.isArray(data.hpRolls)?data.hpRolls.filter((x):x is number=>typeof x==='number'):[],hpCurrent:num(data.hpCurrent),rageUsed:num(data.rageUsed)};
 // Only calculate barbarian-specific combat rules for the barbarian schema.
 const computed=barbarian&&ABILITIES.every(a=>scores[a]!==undefined)?calculate(build):null;
 const trained=barbarian?effectiveSkills(build,build.originChoices):build.skills;
 const tools=barbarian?effectiveTools(build,build.originChoices):asStrings(data.tools);
 const pb=proficiency(level);
 const hpMax=computed?.hpMax??num(data.hpMax);
 const hpCurrent=num(data.hpCurrent)??hpMax;
 const armorClass=num(data.armorClass)??computed?.armorClass;
 const initiative=num(data.initiative)??computed?.initiative;
 const speed=num(data.speed)??computed?.speed;
 const subclass=text(data.subclassId);
 const subclassName=subclass?(SUBCLASSES as Record<string,string>)[subclass]??subclass:undefined;
 return <div className="cs-sheet">
  <header className="cs-header"><div><span className="cs-eyebrow">CHARAKTERBOGEN · D&D 2024</span><h1>{character.name}</h1><p>{character.class_summary??'Klasse unbekannt'} · Stufe {level} · {character.species??'Spezies unbekannt'}</p></div><div className="cs-level"><span>STUFE</span><strong>{level}</strong></div></header>
  {barbarian&&<LevelUpButton id={character.id} level={level} subclassId={subclass} masteries={asStrings(data.weaponMasteries)}/>}<div className="cs-meta"><span><b>Hintergrund:</b> {text(data.backgroundId)??'Nicht angegeben'}</span><span><b>Unterklasse:</b> {subclassName??'Noch nicht gewählt'}</span><span><b>Übungsbonus:</b> {sign(pb)}</span></div>
  <div className="cs-combat">
   <Stat title="Rüstungsklasse" value={armorClass??'–'}/><Stat title="Initiative" value={initiative===undefined?'–':sign(initiative)}/><Stat title="Bewegung" value={speed===undefined?'–':`${speed} m`}/><Stat title="Trefferpunkte" value={hpMax===undefined?'–':`${hpCurrent??'–'} / ${hpMax}`}/><Stat title="Passive Wahrnehmung" value={mods.wisdom===undefined?'–':10+mods.wisdom+(trained.includes('Wahrnehmung')?pb:0)}/>
  </div>
  <CharacterVitals characterId={character.id} initialCurrent={hpCurrent??0} maxHp={hpMax??0} initialTemporary={num(data.hpTemporary)??0} initialUsed={num(data.hitDiceUsed)??0} level={level} dieSize={barbarian?12:(num(data.hitDieSize)??8)} />
  <div className="cs-main">
   <div className="cs-column"><Panel title="Attribute"><div className="cs-abilities">{ABILITIES.map(a=><div className="cs-ability" key={a}><span>{abilityNames[a]}</span><strong>{mods[a]===undefined?'–':sign(mods[a]!)}</strong><small>{shortNames[a]} · {scores[a]??'–'}</small></div>)}</div></Panel>
   <Panel title="Rettungswürfe"><div className="cs-list">{ABILITIES.map(a=>{const proficient=barbarian&&(a==='strength'||a==='constitution');const v=mods[a];return <div key={a}><span>{proficient?'●':'○'} {abilityNames[a]}</span><b>{v===undefined?'–':sign(v+(proficient?pb:0))}</b></div>})}</div><p className="cs-muted">● geübt · ○ ungeübt</p></Panel>
   <Panel title="Fertigkeiten"><div className="cs-list">{SKILLS.map(skill=>{const trainedHere=trained.includes(skill);const a=skillMod[skill];const v=mods[a];return <details key={skill} className="cs-skill-help"><summary><span>{trainedHere?'●':'○'} {skill} <small>({shortNames[a]})</small></span><b>{v===undefined?'–':sign(v+(trainedHere?pb:0))}</b></summary><p>{SKILL_HELP[skill]??"Fertigkeitsprobe passend zur Situation und zum zugehörigen Attribut."}</p></details>})}</div></Panel></div>
   <div className="cs-column"><Panel title="Kampf & Ressourcen">{barbarian?<div className="cs-resource-grid"><Stat title="Kampfrausch" value={`${Math.max(0,(computed?.rageMax??0)-(num(data.rageUsed)??0))} / ${computed?.rageMax??'–'}`} sub="verfügbar"/><Stat title="Rauschschaden" value={computed?sign(computed.rageDamage):'–'}/><Stat title="Angriffe je Aktion" value={computed?.attacks??'–'}/></div>:<p className="cs-muted">Für diese Klasse sind noch keine Kampfdaten hinterlegt.</p>}</Panel>
   {barbarian&&<><Panel title="Klassenmerkmale"><div className="cs-features">{barbarianFeatures.filter(f=>f.level<=level).map(f=><details key={`${f.level}-${f.name}`} className="cs-feature"><summary><b>{f.name}</b><span>Stufe {f.level}</span></summary><p>{f.description}</p></details>)}</div></Panel><Panel title={`Unterklassenmerkmale · ${subclassName??'Nicht gewählt'}`}>{subclass&&barbarianSubclassFeatures[subclass]?<div className="cs-features">{barbarianSubclassFeatures[subclass].filter(f=>f.level<=level).map(f=><details key={`${f.level}-${f.name}`} className="cs-feature"><summary><b>{f.name}</b><span>Stufe {f.level}</span></summary><p>{f.description}</p></details>)}</div>:<p className="cs-muted">Keine Unterklasse gewählt oder keine Merkmalsdaten vorhanden.</p>}</Panel></>}
   <Panel title="Waffenmeisterungen"><WeaponMasteryDetails values={asStrings(data.weaponMasteries)}/></Panel>
   <Panel title="Talente"><div className="cs-features">{asStrings(data.feats).map(f=><details key={f} className="cs-feature"><summary>{f}</summary><p>{LEVEL_FEATS.find(item=>item.id===f)?.description??"Details im Talentverzeichnis prüfen."}</p></details>)}</div></Panel>
   <Panel title="Geldbörse"><CharacterWallet id={character.id} initial={data.wallet}/></Panel><Panel title="Ausrüstung"><EquipmentDetails values={asStrings(data.equipment)} details={asRecord(data.equipmentDetails)}/></Panel>
   <Panel title="Werkzeugübungen"><Tags values={[...tools,...asStrings(data.proficiencies)]}/></Panel>
   <Panel title="Herkunft & Besonderheiten"><p className="cs-muted">{text(data.backgroundId)??'Kein Hintergrund angegeben'}</p>{asStrings(data.languages).length>0&&<><h3>Sprachen</h3><Tags values={asStrings(data.languages)}/></>}</Panel>
   </div>
  </div>
  <p className="cs-footer">Die Werte werden aus den gespeicherten Charakterdaten berechnet. Nicht gespeicherte Angaben bleiben als „–“ gekennzeichnet.</p>
 </div>
}
