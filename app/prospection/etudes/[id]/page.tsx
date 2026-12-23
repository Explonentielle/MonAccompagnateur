import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EtudeEditor from "@/components/etude/EtudeEditor";
import SimulateurEditor from "@/components/etude/SimulateurEditor";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { toEtudeRecord } from "@/lib/etude-record";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Étude | Espace pro",
  robots: { index: false, follow: false },
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EtudePage({ params }: PageProps<"/prospection/etudes/[id]">) {
  const profile = await requireProfile();
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("etudes").select("*, auteur:profiles(nom, email)").eq("id", id).maybeSingle();
  if (!data) notFound();

  const etude = toEtudeRecord(data);
  const auteur = data.auteur ? displayName(data.auteur) : displayName(profile);
  const isAdmin = profile.role === "admin";
  const autreAuteur = etude.userId !== profile.id;
  // Un administrateur modifie les études de toute l'équipe ; un accompagnateur ne voit que les siennes.
  const readOnly = autreAuteur && !isAdmin;
  const suiviModifiable = !readOnly;

  return (
    <>
      <EspaceProNav profile={profile} current="etudes" />
      <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 print:p-0">
        {etude.type === "consommation" ? (
          <EtudeEditor
            initial={etude}
            accompagnateur={auteur}
            readOnly={readOnly}
            suiviModifiable={suiviModifiable}
            isAdmin={isAdmin}
            autreAuteur={autreAuteur}
          />
        ) : (
          <SimulateurEditor
            type={etude.type}
            initial={etude}
            accompagnateur={auteur}
            readOnly={readOnly}
            suiviModifiable={suiviModifiable}
            isAdmin={isAdmin}
            autreAuteur={autreAuteur}
          />
        )}
      </section>
    </>
  );
}
