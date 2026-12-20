import { NextResponse } from "next/server";
import { getProfile } from "@/lib/espace-pro";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** « Désactivé » = compte bloqué ~100 ans : ses portes et études sont conservées. */
const BAN_DURATION = "876000h";

function back(request: Request, query: string) {
  return NextResponse.redirect(new URL(`/prospection/equipe?${query}`, request.url), 303);
}

/** Désactive ou réactive l'accès d'un membre (administrateurs uniquement, jamais soi-même). */
export async function POST(request: Request) {
  const profile = await getProfile();
  if (!profile) return NextResponse.redirect(new URL("/prospection/login", request.url), 303);
  if (profile.role !== "admin") return NextResponse.json({ error: "Réservé aux administrateurs." }, { status: 403 });

  const form = await request.formData();
  const id = String(form.get("id") ?? "");
  const action = String(form.get("action") ?? "");
  if (!UUID_PATTERN.test(id) || (action !== "desactiver" && action !== "reactiver")) return back(request, "erreur=acces");
  if (id === profile.id) return back(request, "erreur=soi");

  try {
    const { error } = await createAdminClient().auth.admin.updateUserById(id, {
      ban_duration: action === "desactiver" ? BAN_DURATION : "none",
    });
    if (error) {
      console.error("Accès membre :", error);
      return back(request, "erreur=acces");
    }
  } catch (error) {
    console.error("Accès membre :", error);
    return back(request, "erreur=serveur");
  }
  return back(request, action === "desactiver" ? "acces=desactive" : "acces=reactive");
}
