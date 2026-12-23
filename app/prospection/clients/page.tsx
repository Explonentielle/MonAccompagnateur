import type { Metadata } from "next";
import Link from "next/link";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { toClientRecord } from "@/lib/clients";
import { formatAdresse } from "@/lib/etude-record";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { TYPES_ETUDE } from "@/lib/simulateurs/saisie";
import { statutInfo, isStatut } from "@/lib/suivi-commercial";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Clients | Espace pro",
  robots: { index: false, follow: false },
};

/** Recherche sans accents ni casse. */
function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Dossiers clients : chacun regroupe les études d'un client (consommation, photovoltaïque, pompe à chaleur). */
export default async function ClientsPage({ searchParams }: PageProps<"/prospection/clients">) {
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";

  const supabase = await createClient();
  // Chacun voit ses dossiers ; un administrateur voit ceux de toute l'équipe (règles d'accès de la base).
  const { data, error } = await supabase
    .from("clients")
    .select("*, auteur:profiles(nom, email), etudes(id, type, statut, supprime_le)")
    .order("updated_at", { ascending: false })
    .limit(500);

  // Dossiers et études supprimés : jamais renvoyés à un accompagnateur ; un administrateur les voit dans la corbeille.
  const lignes = (data ?? []).map((row) => ({
    ...toClientRecord(row),
    auteur: row.auteur,
    etudes: (row.etudes ?? []).filter((etude) => !etude.supprime_le),
  }));
  const supprimes = lignes.filter((client) => client.supprimeLe !== null);
  const corbeille = isAdmin && params.corbeille === "1";
  const tous = corbeille ? supprimes : lignes.filter((client) => client.supprimeLe === null);
  const needle = normalize(q);
  const clients = needle
    ? tous.filter((client) =>
        normalize(`${client.nom} ${client.email} ${client.telephone} ${formatAdresse(client)}`).includes(needle),
      )
    : tous;

  return (
    <>
      <EspaceProNav profile={profile} current="clients" />
      <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">{corbeille ? "Dossiers supprimés" : "Clients"}</h1>
            <p className="mt-1 text-black/60">
              {corbeille
                ? "Masqués dans l'espace de leur auteur. Ouvrez-en un pour le restaurer ou l'effacer définitivement."
                : "Un dossier par client, avec toutes ses études. Il se crée à l'enregistrement de sa première étude."}
            </p>
            {isAdmin && (supprimes.length > 0 || corbeille) && (
              <Link
                href={corbeille ? "/prospection/clients" : "/prospection/clients?corbeille=1"}
                className="mt-2 inline-block text-sm font-semibold text-primary-dark underline"
              >
                {corbeille
                  ? "← Retour aux clients"
                  : `Corbeille : ${supprimes.length} dossier${supprimes.length > 1 ? "s" : ""} supprimé${supprimes.length > 1 ? "s" : ""}`}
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

        {tous.length > 0 && (
          <form method="get" action="/prospection/clients" className="flex gap-2">
            {corbeille && <input type="hidden" name="corbeille" value="1" />}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Rechercher un nom, un email, un téléphone, une commune…"
              aria-label="Rechercher un client"
              className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-4 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-bold transition-colors hover:bg-black/5"
            >
              Rechercher
            </button>
          </form>
        )}

        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            Impossible de charger les clients. Rechargez la page.
          </p>
        ) : tous.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
            Aucun client pour l&apos;instant : le dossier se crée à l&apos;enregistrement d&apos;une étude.
          </p>
        ) : clients.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
            Aucun client ne correspond à votre recherche.{" "}
            <Link href="/prospection/clients" className="font-semibold text-primary-dark underline">
              Tout afficher
            </Link>
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {clients.map((client) => {
              const adresse = formatAdresse(client);
              const mine = client.userId === profile.id;
              return (
                <li key={client.id}>
                  <Link
                    href={`/prospection/clients/${client.id}`}
                    className="flex h-full flex-col gap-3 rounded-2xl border border-black/10 bg-white px-5 py-4 transition-colors hover:border-primary/40"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-lg font-bold">{client.nom || "Client sans nom"}</p>
                      {adresse && <p className="break-words text-sm text-black/60">{adresse}</p>}
                      {(client.email || client.telephone) && (
                        <p className="break-words text-sm text-black/60">
                          {[client.email, client.telephone].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                    {client.etudes.length > 0 && (
                      <ul className="flex flex-wrap gap-2 text-xs">
                        {client.etudes.map((etude) => {
                          const info = statutInfo(isStatut(etude.statut) ? etude.statut : null);
                          return (
                            <li
                              key={etude.id}
                              className="inline-flex items-center gap-1.5 rounded-full bg-secondary/5 px-2.5 py-1 font-bold text-secondary/75"
                            >
                              <span
                                aria-hidden="true"
                                className={`h-2 w-2 rounded-full ${info ? info.pastille : "border border-black/30"}`}
                              />
                              {TYPES_ETUDE.find((type) => type.value === etude.type)?.court ?? "Étude"}
                              {info && <span className="font-semibold text-black/55">· {info.label}</span>}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 text-xs">
                      <span className="font-semibold text-black/60">
                        {client.etudes.length === 0
                          ? "Aucune étude"
                          : `${client.etudes.length} étude${client.etudes.length > 1 ? "s" : ""}`}
                      </span>
                      {isAdmin && (
                        <span
                          className={`rounded-full px-2.5 py-1 font-bold ${
                            mine ? "bg-secondary/5 text-secondary/70" : "bg-accent/10 text-[#b34a06]"
                          }`}
                        >
                          {mine ? "Vous" : `Par ${client.auteur ? displayName(client.auteur) : "Inconnu"}`}
                        </span>
                      )}
                      {client.accordContact && (
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 font-bold text-primary-dark">
                          ✓ Accord pour être recontacté
                        </span>
                      )}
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
