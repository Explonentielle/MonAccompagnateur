import type { Metadata } from "next";
import EspaceProNav from "@/components/prospection/EspaceProNav";
import ProspectionApp from "@/components/prospection/ProspectionApp";
import type { Member } from "@/components/prospection/ProspectionApp";
import { displayName, requireProfile } from "@/lib/espace-pro";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Prospection terrain",
  robots: { index: false, follow: false },
};

export default async function ProspectionPage({ searchParams }: PageProps<"/prospection">) {
  // Double vérification : proxy.ts filtre déjà, mais on ne s'y fie pas seul.
  const profile = await requireProfile();
  const { membre } = await searchParams;

  // Un administrateur peut consulter la prospection de chaque membre (lecture seule).
  let members: Member[] = [];
  if (profile.role === "admin") {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("id, nom, email").order("created_at");
    members = (data ?? []).map((member) => ({ id: member.id, name: displayName(member) }));
  }
  const initialMemberId = typeof membre === "string" && members.some((m) => m.id === membre) ? membre : undefined;

  return (
    <>
      <EspaceProNav profile={profile} current="prospection" />
      <ProspectionApp
        key={initialMemberId ?? profile.id}
        userId={profile.id}
        isAdmin={profile.role === "admin"}
        members={members}
        initialMemberId={initialMemberId}
      />
    </>
  );
}
