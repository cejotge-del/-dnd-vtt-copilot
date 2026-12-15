'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { validate, type Build } from '@/lib/rules/barbarian-builder';
export async function createBarbarianCharacter(formData:FormData):Promise<void> {
 const supabase=await createClient();
 const {data,error:authError}=await supabase.auth.getClaims();
 const userId=data?.claims?.sub;
 if(authError||typeof userId!=='string') throw new Error('Bitte anmelden.');
 let build:Build;
 try { build=JSON.parse(String(formData.get('build')??'')) as Build; } catch {throw new Error('Ungültige Charakterdaten.');}
 const errors=validate(build); if(errors.length) throw new Error(errors.join(' '));
 const {error}=await supabase.from('characters').insert({owner_id:userId,name:build.name.trim(),level:build.level,class_summary:'Barbar',species:build.speciesId,schema_version:1,character_data:{classId:'barbarian',speciesId:build.speciesId,backgroundId:build.backgroundId,subclassId:build.subclassId,abilityScores:build.abilityScores,backgroundBonuses:build.backgroundBonuses,skills:build.skills,weaponMasteries:build.weaponMasteries,equipment:build.equipment,feats:build.feats,proficiencies:(build as Build & {proficiencies?:string[]}).proficiencies??[],originChoices:build.originChoices,originGrants:(build as Build & {originGrants?:unknown[]}).originGrants??[],hpCurrent:undefined,hpMethod:build.hpMethod??'fixed',hpRolls:build.hpMethod==='rolled'?build.hpRolls:[],rageUsed:build.rageUsed}});
 if(error) throw new Error('Speichern fehlgeschlagen: '+error.message);
 revalidatePath('/characters');
}
