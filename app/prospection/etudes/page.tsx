import type { Metadata } from "next";
import Link from "next/link";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { calculerEtude, formatEuros } from "@/lib/etude";
import { formatDateFr, toEtudeRecord } from "@/lib/etude-record";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Études — Espace pro",
  robots: { index: false, follow: false },
};

export default async function EtudesPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  // Un administrateur voit les études de toute l'équipe (règles d'accès de la base).
  const { data, error } = await supabase
    .from("etudes")
    .select("*, auteur:profiles(nom, email)")
    .order("created_at", { ascending: false })
    .limit(200);

  const etudes = (data ?? []).map((row) => ({ ...toEtudeRecord(row), auteur: row.auteur }));

  return (
    <>
      <EspaceProNav profile={profile} current="etudes" />
      <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">Études de consommation</h1>
            <p className="mt-1 text-black/60">Projection des dépenses d&apos;énergie du client sur 5 et 10 ans.</p>
          </div>
          <Link
            href="/prospection/etudes/nouvelle"
            className="rounded-xl bg-primary-dark px-5 py-3 text-base font-bold text-white transition-colors hover:bg-primary"
          >
            Nouvelle étude
          </Link>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            Impossible de charger les études. Rechargez la page.
          </p>
        ) : etudes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
            Aucune étude pour l&apos;instant.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {etudes.map((etude) => {
              const resultat = calculerEtude(etude.elec, etude.gaz, etude.taux);
              const autre = etude.userId !== profile.id && etude.auteur;
              return (
                <li key={etude.id}>
                  <Link
                    href={`/prospection/etudes/${etude.id}`}
                    className="block rounded-2xl border border-black/10 bg-white px-5 py-4 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-bold">{etude.clientNom || "Client sans nom"}</p>
                        <p className="text-sm text-black/55">
                          {formatDateFr(etude.createdAt)}
                          {etude.clientCommune ? ` · ${etude.clientCommune}` : ""}
                          {autre ? ` · ${displayName(autre)}` : ""}
                        </p>
                      </div>
                      {etude.envoyeeLe && (
                        <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-dark">
                          Envoyée
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm">
                      {formatEuros(resultat.aujourdhui.mensuel)} / mois aujourd&apos;hui ·{" "}
                      <strong>{formatEuros(resultat.cumul10)}</strong> sur 10 ans ({etude.taux} %)
                    </p>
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
