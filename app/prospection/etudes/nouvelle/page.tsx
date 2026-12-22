import type { Metadata } from "next";
import EtudeEditor from "@/components/etude/EtudeEditor";
import SimulateurEditor from "@/components/etude/SimulateurEditor";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { displayName, requireProfile } from "@/lib/espace-pro";

export const metadata: Metadata = {
  title: "Nouvelle étude | Espace pro",
  robots: { index: false, follow: false },
};

/** ?type=pv (photovoltaïque) ou ?type=pac (pompe à chaleur) ; sans type : étude de consommation. */
export default async function NouvelleEtudePage({ searchParams }: PageProps<"/prospection/etudes/nouvelle">) {
  const profile = await requireProfile();
  const { type } = await searchParams;
  const accompagnateur = displayName(profile);

  return (
    <>
      <EspaceProNav profile={profile} current="etudes" />
      <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 print:p-0">
        {type === "pv" || type === "pac" ? (
          <SimulateurEditor key={type} type={type} initial={null} accompagnateur={accompagnateur} />
        ) : (
          <EtudeEditor initial={null} accompagnateur={accompagnateur} />
        )}
      </section>
    </>
  );
}
