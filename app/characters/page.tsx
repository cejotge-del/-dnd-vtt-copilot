export const instant = false;

import Link from "next/link";
import BarbarianCreateForm from "@/components/barbarian-create-form";
import { redirect } from "next/navigation";

import type { Character } from "@/lib/characters";
import { createClient } from "@/lib/supabase/server";
import { createTestCharacter } from "./actions";
import { deleteCharacter } from "./character-management-actions";

export default async function CharactersPage() {
  const supabase = await createClient();

  const { data: authData, error: authError } =
    await supabase.auth.getClaims();

  if (authError || !authData?.claims) {
    redirect("/auth/login");
  }

  const { data, error } = await supabase
    .from("characters")
    .select("*")
    .eq("owner_id", authData.claims.sub)
    .order("updated_at", { ascending: false });

  const characters = (data ?? []) as Character[];

  return (
    <main className="app-main">
      <section className="compendium">
        <div className="compendium__header">
          <div>
            <p className="compendium__eyebrow">
              Dein Account
            </p>

            <h1>Meine Charaktere</h1>

            <p>
              Verwalte deine gespeicherten Charaktere und
              erstelle neue Abenteurer.
            </p>
          </div>

          <Link className="compendium__reset" href="/">
            Zur Startseite
          </Link>
        </div>

        <form
  action={createTestCharacter}
  className="character-create-form"
        >
          <button className="compendium__reset" type="submit">
            Testcharakter erstellen
          </button>
        </form>

        <BarbarianCreateForm />

        {error ? (
          <p className="spell-card__hint" role="alert">
            Die Charaktere konnten nicht geladen werden:{" "}
            {error.message}
          </p>
        ) : null}

        {!error && characters.length === 0 ? (
          <div className="compendium__empty-result">
            <div
              className="compendium__empty-rune"
              aria-hidden="true"
            >
              ✧
            </div>

            <h2>Noch keine Charaktere</h2>

            <p>
              Sobald du einen Charakter erstellst, wird er
              accountgebunden hier angezeigt.
            </p>
          </div>
        ) : null}

        {!error && characters.length > 0 ? (
          <div className="compendium__results">
            {characters.map((character) => (
              <article
                className="spell-card"
                key={character.id}
              >
                <div className="spell-card__identity">
                  <strong>{character.name}</strong>

                  <span>
                    Stufe {character.level}
                    {character.class_summary
                      ? ` · ${character.class_summary}`
                      : ""}
                    {character.species
                      ? ` · ${character.species}`
                      : ""}
                  </span>
                </div>
                <div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:14}}>
                  <Link className="compendium__reset" href={`/characters/${character.id}`}>Charakter öffnen</Link>
                  <form action={deleteCharacter}><input type="hidden" name="id" value={character.id}/><button className="compendium__reset" type="submit">Löschen</button></form>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
