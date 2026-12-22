import type { Metadata } from "next";
import Link from "next/link";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { calculerEtude, formatEuros } from "@/lib/etude";
import type { ReactNode } from "react";
import { formatAdresse, formatDateFr, toEtudeRecord } from "@/lib/etude-record";
import type { EtudeRecord } from "@/lib/etude-record";
import { TYPES_ETUDE, isTypeEtude, resumerDepuisDonnees } from "@/lib/simulateurs/saisie";
import type { TypeEtude } from "@/lib/simulateurs/saisie";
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

/** Ligne de chiffres clés d'une étude, selon son type. */
function resumeCarte(etude: EtudeRecord): ReactNode {
  if (etude.type === "consommation") {
    const resultat = calculerEtude(etude.elec, etude.gaz, etude.taux);
    return (
      <>
        {formatEuros(resultat.aujourdhui.mensuel)} / mois aujourd&apos;hui · <strong>{formatEuros(resultat.cumul10)}</strong> sur
        10 ans ({etude.taux} %)
      </>
    );
  }
  const { resultat } = resumerDepuisDonnees(etude.type, etude.donnees);
  if (!resultat) return <span className="text-black/55">Étude à compléter</span>;
  const economie = "economieInitiale" in resultat ? resultat.economieInitiale : resultat.lignes[0].economie;
  const gain = resultat.gainNet[20];
  return (
    <>
      Économie {formatEuros(economie)} / an aujourd&apos;hui
      {gain !== null && (
        <>
          {" "}
          · gain net sur 20 ans <strong>{formatEuros(gain)}</strong>
        </>
      )}
    </>
  );
}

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

  const supabase = await createClient();
  // Chacun voit ses études ; un administrateur voit celles de toute l'équipe (règles d'accès de la base).
  const { data, error } = await supabase
    .from("etudes")
    .select("*, auteur:profiles(id, nom, email)")
    .order("created_at", { ascending: false })
    .limit(500);

  const toutes = (data ?? []).map((row) => ({ ...toEtudeRecord(row), auteur: row.auteur }));

  // Filtre par accompagnateur (administrateur) : liste des auteurs présents, avec leur nombre d'études.
  const auteurs = new Map<string, { nom: string; count: number }>();
  for (const etude of toutes) {
    const current = auteurs.get(etude.userId);
    if (current) current.count++;
    else auteurs.set(etude.userId, { nom: etude.auteur ? displayName(etude.auteur) : "Inconnu", count: 1 });
  }
  const auteurActif = isAdmin && auteurParam && auteurs.has(auteurParam) ? auteurParam : null;

  const needle = normalize(q);
  const etudes = toutes.filter(
    (etude) =>
      (!auteurActif || etude.userId === auteurActif) &&
      (!typeActif || etude.type === typeActif) &&
      (!needle ||
        normalize(`${etude.clientNom} ${etude.clientCommune} ${etude.clientAdresse} ${etude.clientCodePostal}`).includes(
          needle,
        )),
  );

  const href = (auteur: string | null, type: TypeEtude | null = typeActif) => {
    const search = new URLSearchParams();
    if (auteur) search.set("auteur", auteur);
    if (type) search.set("type", type);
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
            <h1 className="text-3xl font-extrabold">Études</h1>
            <p className="mt-1 text-black/60">
              {isAdmin
                ? "Les études de toute l'équipe. Vous pouvez consulter celles des autres, seul leur auteur peut les modifier."
                : "Vos études : consommation, rentabilité photovoltaïque et rentabilité pompe à chaleur."}
            </p>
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
              {auteurActif && <input type="hidden" name="auteur" value={auteurActif} />}
              {typeActif && <input type="hidden" name="type" value={typeActif} />}
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Rechercher un client, une commune, une adresse…"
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
            {etudes.map((etude) => {
              const adresse = formatAdresse({
                adresse: etude.clientAdresse,
                codePostal: etude.clientCodePostal,
                commune: etude.clientCommune,
              });
              const mine = etude.userId === profile.id;
              const auteurNom = etude.auteur ? displayName(etude.auteur) : "Inconnu";
              return (
                <li key={etude.id}>
                  <Link
                    href={`/prospection/etudes/${etude.id}`}
                    className="flex h-full flex-col gap-3 rounded-2xl border border-black/10 bg-white px-5 py-4 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words text-lg font-bold">{etude.clientNom || "Client sans nom"}</p>
                        {adresse && <p className="break-words text-sm text-black/60">{adresse}</p>}
                      </div>
                      {etude.envoyeeLe ? (
                        <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-dark">
                          Envoyée
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-black/5 px-3 py-1 text-xs font-bold text-black/55">
                          Non envoyée
                        </span>
                      )}
                    </div>
                    <p className="text-sm">{resumeCarte(etude)}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 text-xs">
                      <span className="rounded-full bg-secondary/5 px-2.5 py-1 font-bold text-secondary/75">
                        {TYPES_ETUDE.find((type) => type.value === etude.type)?.court}
                      </span>
                      {isAdmin && (
                        <span
                          className={`rounded-full px-2.5 py-1 font-bold ${
                            mine ? "bg-secondary/5 text-secondary/70" : "bg-accent/10 text-[#b34a06]"
                          }`}
                        >
                          {mine ? "Vous" : `Par ${auteurNom}`}
                        </span>
                      )}
                      {etude.accordContact && (
                        <span
                          title="Le client accepte d'être recontacté par Votre Accompagnateur"
                          className="rounded-full bg-primary/10 px-2.5 py-1 font-bold text-primary-dark"
                        >
                          ✓ Accord pour être recontacté
                        </span>
                      )}
                      <span className="text-black/50">Créée le {formatDateFr(etude.createdAt)}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
