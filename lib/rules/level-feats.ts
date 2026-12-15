export const LEVEL_FEATS = [
 {id:'alert',name:'Wachsam',description:'Du erhältst einen Bonus auf Initiative in Höhe deines Übungsbonus und kannst deine Initiative mit einem willigen Verbündeten tauschen.',minLevel:4},
 {id:'tough',name:'Zäh',description:'Dein Trefferpunktemaximum steigt um 2 pro Charakterstufe und bei jeder weiteren Stufe um 2.',minLevel:4},
 {id:'skilled',name:'Begabt',description:'Du erhältst Übung in drei Fertigkeiten oder Werkzeugen deiner Wahl. Die Detailauswahl muss separat umgesetzt werden.',minLevel:4},
] as const;
export function featEligible(id:string,level:number){return LEVEL_FEATS.some(f=>f.id===id && level>=f.minLevel)}
