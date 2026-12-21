import type { Metadata } from "next";
import EtudeEditor from "@/components/etude/EtudeEditor";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import { displayName, requireProfile } from "@/lib/espace-pro";

export const metadata: Metadata = {
  title: "Nouvelle étude | Espace pro",
  robots: { index: false, follow: false },
};

export default async function NouvelleEtudePage() {
  const profile = await requireProfile();

  return (
    <>
      <EspaceProNav profile={profile} current="etudes" />
      <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 print:p-0">
        <EtudeEditor initial={null} accompagnateur={displayName(profile)} />
      </section>
    </>
  );
}
