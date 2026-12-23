import type { Metadata } from "next";
import Link from "next/link";
import EtudeCarte from "@/components/etude/EtudeCarte";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { toEtudeRecord } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import { TYPES_ETUDE, isTypeEtude } from "@/lib/simulateurs/saisie";
import type { TypeEtude } from "@/lib/simulateurs/saisie";
import { STATUTS, isStatut } from "@/lib/suivi-commercial";
import type { Statut } from "@/lib/suivi-commercial";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Études | Espace pro",
  robots: { index: false, follow: false },
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Recherche sans accents ni casse. */
function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

type FiltreStatut = Statut | "aucun";

function chipClass(active: boolean): string {
  return `inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
    active ? "border-primary-dark bg-primary-dark text-white" : "border-black/10 bg-white text-secondary/75 hover:border-primary/40"
  }`;
}

export default async function EtudesPage({ searchParams }: PageProps<"/prospection/etudes">) {
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const auteurParam = typeof params.auteur === "string" && UUID_PATTERN.test(params.auteur) ? params.auteur : null;
  const typeActif = isTypeEtude(params.type) ? params.type : null;
  // Suivi commercial : un statut, ou « aucun » pour les études sans statut.
  const statutActif: FiltreStatut | null = isStatut(params.statut) || params.statut === "aucun" ? params.statut : null;

  const supabase = await createClient();
  // Chacun voit ses études ; un administrateur voit celles de toute l'équipe (règles d'accès de la base).
  const { data, error } = await supabase
    .from("etudes")
    .select("*, auteur:profiles(id, nom, email)")
    .order("created_at", { ascending: false })
    .limit(500);

  // Études supprimées : jamais renvoyées à un accompagnateur ; un administrateur les consulte dans la corbeille.
  const lignes = (data ?? []).map((row) => ({ ...toEtudeRecord(row), auteur: row.auteur }));
  const supprimees = lignes.filter((etude) => etude.supprimeLe !== null);
  const corbeille = isAdmin && params.corbeille === "1";
  const toutes = corbeille ? supprimees : lignes.filter((etude) => etude.supprimeLe === null);

  // Filtre par accompagnateur (administrateur) : liste des auteurs présents, avec leur nombre d'études.
  const auteurs = new Map<string, { nom: string; count: number }>();
  for (const etude of toutes) {
    const current = auteurs.get(etude.userId);
    if (current) current.count++;
    else auteurs.set(etude.userId, { nom: etude.auteur ? displayName(etude.auteur) : "Inconnu", count: 1 });
  }
  const auteurActif = isAdmin && auteurParam && auteurs.has(auteurParam) ? auteurParam : null;

  const needle = normalize(q);
  const correspondStatut = (etude: EtudeRecord, filtre: FiltreStatut | null) =>
    !filtre || (filtre === "aucun" ? etude.suivi.statut === null : etude.suivi.statut === filtre);
  // Filtres de l'accompagnateur, du type et de la recherche (client, adresse ou produit), avant le statut.
  const filtrees = toutes.filter(
    (etude) =>
      (!auteurActif || etude.userId === auteurActif) &&
      (!typeActif || etude.type === typeActif) &&
      (!needle ||
        normalize(
          `${etude.clientNom} ${etude.clientCommune} ${etude.clientAdresse} ${etude.clientCodePostal} ${etude.suivi.produit}`,
        ).includes(needle)),
  );
  const etudes = filtrees.filter((etude) => correspondStatut(etude, statutActif));

  const href = (
    auteur: string | null,
    type: TypeEtude | null = typeActif,
    statut: FiltreStatut | null = statutActif,
  ) => {
    const search = new URLSearchParams();
    if (corbeille) search.set("corbeille", "1");
    if (auteur) search.set("auteur", auteur);
    if (type) search.set("type", type);
    if (statut) search.set("statut", statut);
    if (q) search.set("q", q);
    const query = search.toString();
    return query ? `/prospection/etudes?${query}` : "/prospection/etudes";
  };

  return (
    <>
      <EspaceProNav profile={profile} current="etudes" />
      <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">{corbeille ? "Études supprimées" : "Études"}</h1>
            <p className="mt-1 text-black/60">
              {corbeille
                ? "Masquées dans l'espace de leur auteur. Ouvrez-en une pour la restaurer ou l'effacer définitivement."
                : isAdmin
                  ? "Les études de toute l'équipe : vous pouvez consulter et modifier celles des autres."
                  : "Vos études : consommation, rentabilité photovoltaïque et rentabilité pompe à chaleur."}
            </p>
            {isAdmin && (supprimees.length > 0 || corbeille) && (
              <Link
                href={corbeille ? "/prospection/etudes" : "/prospection/etudes?corbeille=1"}
                className="mt-2 inline-block text-sm font-semibold text-primary-dark underline"
              >
                {corbeille ? "← Retour aux études" : `Corbeille : ${supprimees.length} étude${supprimees.length > 1 ? "s" : ""} supprimée${supprimees.length > 1 ? "s" : ""}`}
              </Link>
            )}
          </div>
          <Link
            href="/prospection/etudes/nouvelle"
            className="rounded-xl bg-primary-dark px-5 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
          >
            + Nouvelle étude
          </Link>
        </div>

        {toutes.length > 0 && (
          <div className="space-y-3">
            <form method="get" action="/prospection/etudes" className="flex gap-2">
              {corbeille && <input type="hidden" name="corbeille" value="1" />}
              {auteurActif && <input type="hidden" name="auteur" value={auteurActif} />}
              {typeActif && <input type="hidden" name="type" value={typeActif} />}
              {statutActif && <input type="hidden" name="statut" value={statutActif} />}
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Rechercher un client, une commune, une adresse, un produit…"
                aria-label="Rechercher une étude"
                className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-4 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-bold transition-colors hover:bg-black/5"
              >
                Rechercher
              </button>
            </form>

            <nav aria-label="Filtrer par type d'étude" className="flex flex-wrap gap-2">
              <Link href={href(auteurActif, null)} className={chipClass(!typeActif)}>
                Tous les types
              </Link>
              {TYPES_ETUDE.map((type) => (
                <Link key={type.value} href={href(auteurActif, type.value)} className={chipClass(typeActif === type.value)}>
                  {type.court}{" "}
                  <span className="opacity-70">{toutes.filter((etude) => etude.type === type.value).length}</span>
                </Link>
              ))}
            </nav>

            <nav aria-label="Filtrer par statut commercial" className="flex flex-wrap gap-2">
              <Link href={href(auteurActif, typeActif, null)} className={chipClass(!statutActif)}>
                Tous les statuts
              </Link>
              {STATUTS.map((statut) => (
                <Link key={statut.value} href={href(auteurActif, typeActif, statut.value)} className={chipClass(statutActif === statut.value)}>
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${statut.pastille}`} />
                  {statut.label}{" "}
                  <span className="opacity-70">{filtrees.filter((etude) => correspondStatut(etude, statut.value)).length}</span>
                </Link>
              ))}
              <Link href={href(auteurActif, typeActif, "aucun")} className={chipClass(statutActif === "aucun")}>
                Sans statut <span className="opacity-70">{filtrees.filter((etude) => correspondStatut(etude, "aucun")).length}</span>
              </Link>
            </nav>

            {isAdmin && auteurs.size > 1 && (
              <nav aria-label="Filtrer par accompagnateur" className="flex flex-wrap gap-2">
                <Link href={href(null)} className={chipClass(!auteurActif)}>
                  Toute l&apos;équipe <span className="opacity-70">{toutes.length}</span>
                </Link>
                {[...auteurs.entries()].map(([id, auteur]) => (
                  <Link key={id} href={href(id)} className={chipClass(auteurActif === id)}>
                    {id === profile.id ? "Mes études" : auteur.nom} <span className="opacity-70">{auteur.count}</span>
                  </Link>
                ))}
              </nav>
            )}
          </div>
        )}

        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            Impossible de charger les études. Rechargez la page.
          </p>
        ) : toutes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
            Aucune étude pour l&apos;instant.
          </p>
        ) : etudes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
            Aucune étude ne correspond à votre recherche.{" "}
            <Link href={href(auteurActif)} className="font-semibold text-primary-dark underline">
              Tout afficher
            </Link>
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {etudes.map((etude) => (
              <li key={etude.id}>
                <EtudeCarte
                  etude={etude}
                  auteur={
                    isAdmin
                      ? { nom: etude.auteur ? displayName(etude.auteur) : "Inconnu", vous: etude.userId === profile.id }
                      : null
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
