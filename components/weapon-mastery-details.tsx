"use client";
import {useState} from 'react';
import masteries from '@/lib/rules/weapon-masteries-2024.json';
export default function WeaponMasteryDetails({values}:{values:string[]}){
 const [active,setActive]=useState<string|null>(null);
 const weapons=masteries.weapons as Record<string,string>;
 const effects=masteries.effects as Record<string,string>;
 return <div className="cs-equipment">{values.length? [...new Set(values)].map(name=>{const mastery=weapons[name]??name;return <div className="cs-equipment-entry" key={name} onMouseEnter={()=>setActive(name)} onMouseLeave={()=>setActive(v=>v===name?null:v)}><button type="button" aria-expanded={active===name} onClick={()=>setActive(v=>v===name?null:name)}>{name} · {mastery} ⓘ</button>{active===name&&<div className="cs-equipment-popover cs-info-card"><span className="cs-info-label">WAFFENMEISTERUNG</span><h3>{mastery}</h3><p><b>Waffe:</b> {name}</p><p>{effects[mastery]??'Für diese Meisterschaft fehlen noch Regeldetails.'}</p><button type="button" onClick={()=>setActive(null)}>Schließen</button></div>}</div>}):<p className="cs-muted">Keine Meisterungen gewählt.</p>}</div>
}
