"use client";
import {useState} from 'react';
import reference from '@/lib/rules/equipment-reference-2024.json';
import masteries from '@/lib/rules/weapon-masteries-2024.json';
export default function EquipmentDetails({values,details}:{values:string[];details:Record<string,unknown>}){
 const [active,setActive]=useState<string|null>(null);
 if(!values.length)return <p className="cs-muted">Keine Einträge</p>;
 return <div className="cs-equipment">{[...new Set(values)].map(item=>{
 const clean=item.replace(/^\d+\s+/, '').trim();
 const info=details[item]??details[clean]??(reference as Record<string,unknown>)[item]??(reference as Record<string,unknown>)[clean];
 const weapon=(masteries.weapons as Record<string,string>)[clean];
 const rows=info&&typeof info==='object'&&!Array.isArray(info)?Object.entries(info as Record<string,unknown>):[];
 const description=typeof info==='string'?info:!rows.length?'Für diesen Gegenstand sind noch keine Detaildaten hinterlegt.':'';
 return <div key={item} className="cs-equipment-entry" onMouseEnter={()=>setActive(item)} onMouseLeave={()=>setActive(v=>v===item?null:v)}><button type="button" aria-expanded={active===item} onClick={()=>setActive(v=>v===item?null:item)}>{item} ⓘ</button>{active===item&&<div className="cs-equipment-popover cs-info-card" role="region" aria-label={'Details zu '+item}><span className="cs-info-label">{weapon?'WAFFENWERTE':'AUSRÜSTUNG'}</span><h3>{clean}</h3>{rows.length>0?<dl className="cs-info-grid">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{typeof v==='object'?JSON.stringify(v):String(v)}</dd></div>)}</dl>:<p>{description}</p>}{weapon&&<p className="cs-info-hint">Waffenmeisterschaft: {weapon}. Die Regelwirkung steht unter Waffenmeisterungen.</p>}<button type="button" onClick={()=>setActive(null)}>Schließen</button></div>}</div>})}</div>
}
