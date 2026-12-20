import type { Metadata } from "next";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import ProspectionApp from "@/components/prospection/ProspectionApp";
import { requireProfile } from "@/lib/espace-pro";

export const metadata: Metadata = {
  title: "Prospection terrain",
  robots: { index: false, follow: false },
};

export default async function ProspectionPage() {
  // Double vérification : proxy.ts filtre déjà, mais on ne s'y fie pas seul.
  const profile = await requireProfile();

  return (
    <>
      <EspaceProNav profile={profile} current="prospection" />
      <ProspectionApp userId={profile.id} />
    </>
  );
}
