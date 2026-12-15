import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ProspectionApp from "@/components/prospection/ProspectionApp";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/prospection-auth";

export const metadata: Metadata = {
  title: "Prospection terrain",
  robots: { index: false, follow: false },
};

export default async function ProspectionPage() {
  // Double vérification : proxy.ts filtre déjà, mais on ne s'y fie pas seul.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await verifySessionToken(token))) redirect("/prospection/login");

  return <ProspectionApp />;
}
