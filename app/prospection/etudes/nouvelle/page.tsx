import type { Metadata } from "next";
import EtudeEditor from "@/components/etude/EtudeEditor";
import SimulateurEditor from "@/components/etude/SimulateurEditor";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { UUID_PATTERN, toClientRecord } from "@/lib/clients";
import type { ClientRecord } from "@/lib/clients";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Nouvelle étude | Espace pro",
  robots: { index: false, follow: false },
};

/**
 * ?type=pv (photovoltaïque) ou ?type=pac (pompe à chaleur) ; sans type : étude de consommation.
 * ?client=<id> : étude ajoutée au dossier de ce client (fiche préremplie), s'il appartient à l'accompagnateur.
 */
export default async function NouvelleEtudePage({ searchParams }: PageProps<"/prospection/etudes/nouvelle">) {
  const profile = await requireProfile();
  const { type, client: clientParam } = await searchParams;
  const accompagnateur = displayName(profile);

  let client: ClientRecord | null = null;
  if (typeof clientParam === "string" && UUID_PATTERN.test(clientParam)) {
    const supabase = await createClient();
    const { data } = await supabase.from("clients").select("*").eq("id", clientParam).eq("user_id", profile.id).is("supprime_le", null).maybeSingle();
    client = data ? toClientRecord(data) : null;
  }

  return (
    <>
      <EspaceProNav profile={profile} current="etudes" />
      <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 print:p-0">
        {type === "pv" || type === "pac" ? (
          <SimulateurEditor key={type} type={type} initial={null} accompagnateur={accompagnateur} client={client} />
        ) : (
          <EtudeEditor initial={null} accompagnateur={accompagnateur} client={client} />
        )}
      </section>
    </>
  );
}
