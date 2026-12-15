export const instant = false;
import Link from 'next/link';
import {notFound, redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import CharacterSheet from '@/components/character-sheet';
export default async function CharacterDetails({params}:{params:Promise<{id:string}>}) {
 const {id}=await params;
 const supabase=await createClient();
 const {data:auth}=await supabase.auth.getClaims();
 if(!auth?.claims?.sub) redirect('/auth/login');
 const {data:character,error}=await supabase.from('characters').select('*').eq('id',id).eq('owner_id',auth.claims.sub).maybeSingle();
 if(error||!character) notFound();
 return <main className="app-main"><section className="compendium"><Link href="/characters">← Meine Charaktere</Link><CharacterSheet character={character}/></section></main>;
}
