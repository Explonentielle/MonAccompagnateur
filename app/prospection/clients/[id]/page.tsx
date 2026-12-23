import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ClientDossier from "@/components/etude/ClientDossier";
import EtudeCarte from "@/components/etude/EtudeCarte";
import { lienNouvelle } from "@/components/etude/EtudeTypeTabs";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { UUID_PATTERN, toClientRecord } from "@/lib/clients";
import { toEtudeRecord } from "@/lib/etude-record";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { TYPES_ETUDE } from "@/lib/simulateurs/saisie";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dossier client | Espace pro",
  robots: { index: false, follow: false },
};

/** Dossier client : coordonnées, toutes ses études (consommation, PV, PAC) et ajout d'une étude. */
export default async function ClientPage({ params }: PageProps<"/prospection/clients/[id]">) {
  const profile = await requireProfile();
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*, auteur:profiles(nom, email)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const client = toClientRecord(data);
  const mine = client.userId === profile.id;

  const { data: lignes, error } = await supabase
    .from("etudes")
    .select("*, auteur:profiles(nom, email)")
    .eq("client_id", id)
    .order("created_at", { ascending: false });
  // Un accompagnateur ne reçoit que ses études actives ; un administrateur voit aussi les supprimées (signalées).
  const etudes = (lignes ?? []).map((row) => ({ ...toEtudeRecord(row), auteur: row.auteur }));
  const actives = etudes.filter((etude) => etude.supprimeLe === null);
  const isAdmin = profile.role === "admin";
  const supprime = client.supprimeLe !== null;

  return (
    <>
      <EspaceProNav profile={profile} current="clients" />
      <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/prospection/clients" className="text-sm font-semibold text-primary-dark hover:underline">
            ← Tous les clients
          </Link>
          {isAdmin && !mine && data.auteur && (
            <span className="rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-[#b34a06]">
              Dossier de {displayName(data.auteur)}
            </span>
          )}
        </div>
        <h1 className="break-words text-2xl font-extrabold sm:text-3xl">{client.nom || "Client sans nom"}</h1>

        <ClientDossier client={client} nombreEtudes={actives.length} readOnly={!mine && !isAdmin} isAdmin={isAdmin} />

        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-semibold">
              Études <span className="text-black/50">({actives.length})</span>
            </h2>
          </div>
          {mine && !supprime && (
            <nav aria-label="Ajouter une étude à ce dossier" className="grid gap-2 sm:grid-cols-3">
              {TYPES_ETUDE.map((type) => (
                <Link
                  key={type.value}
                  href={lienNouvelle(type.value, client.id)}
                  className="flex min-h-[3.25rem] items-center justify-center rounded-2xl border border-black/15 bg-white px-3 py-2 text-center text-sm font-bold text-secondary/80 transition-colors hover:border-primary/40"
                >
                  + {type.label}
                </Link>
              ))}
            </nav>
          )}
          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              Impossible de charger les études. Rechargez la page.
            </p>
          ) : etudes.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-black/15 px-4 py-10 text-center text-sm text-black/55">
              Aucune étude dans ce dossier pour l&apos;instant.
            </p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {etudes.map((etude) => (
                <li key={etude.id}>
                  <EtudeCarte
                    etude={etude}
                    titre="type"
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
      </section>
    </>
  );
}
