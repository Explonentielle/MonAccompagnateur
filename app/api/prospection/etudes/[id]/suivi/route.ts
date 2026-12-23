import { NextResponse } from "next/server";
import { getProfile } from "@/lib/espace-pro";
import { PRIX_MAX, PRODUIT_MAX, isStatut } from "@/lib/suivi-commercial";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorResponse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/**
 * Suivi commercial d'une étude (statut, produit, prix TTC), enregistré à chaque modification.
 * Autorisé à l'auteur de l'étude et aux administrateurs ; seules ces trois colonnes sont modifiées.
 */
export async function PATCH(request: Request, ctx: RouteContext<"/api/prospection/etudes/[id]/suivi">) {
  const profile = await getProfile();
  if (!profile) return errorResponse("Session expirée : reconnectez-vous.", 401);

  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) return errorResponse("Étude introuvable.", 404);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Requête invalide.", 400);
  }
  if (!body || typeof body !== "object") return errorResponse("Requête invalide.", 400);
  const input = body as Record<string, unknown>;

  const changes: Database["public"]["Tables"]["etudes"]["Update"] = {};
  if ("statut" in input) {
    if (input.statut !== null && !isStatut(input.statut)) return errorResponse("Statut inconnu.", 400);
    changes.statut = input.statut;
  }
  if ("produit" in input) {
    if (typeof input.produit !== "string") return errorResponse("Produit invalide.", 400);
    const produit = input.produit.trim();
    if (produit.length > PRODUIT_MAX) return errorResponse(`Produit : ${PRODUIT_MAX} caractères au maximum.`, 400);
    changes.produit = produit;
  }
  if ("prixTtc" in input) {
    const prix = input.prixTtc;
    if (prix !== null && (typeof prix !== "number" || !Number.isFinite(prix) || prix < 0 || prix >= PRIX_MAX)) {
      return errorResponse("Prix TTC invalide.", 400);
    }
    changes.prix_ttc = prix === null ? null : Math.round(prix * 100) / 100;
  }
  if (Object.keys(changes).length === 0) return errorResponse("Aucune modification.", 400);

  // Lecture avec les droits de l'utilisateur : une étude invisible pour lui n'existe pas.
  const supabase = await createClient();
  const { data: etude, error } = await supabase.from("etudes").select("id, user_id").eq("id", id).maybeSingle();
  if (error || !etude) return errorResponse("Étude introuvable.", 404);

  const auteur = etude.user_id === profile.id;
  if (!auteur && profile.role !== "admin") {
    return errorResponse("Seuls l'auteur de l'étude et un administrateur peuvent modifier son suivi.", 403);
  }

  const majLe = new Date().toISOString();
  changes.suivi_maj_le = majLe;
  try {
    // L'auteur passe par ses propres droits ; l'administrateur, qui ne peut pas modifier l'étude d'un autre
    // par les règles d'accès, passe par le client serveur, limité ici aux trois champs du suivi.
    const client = auteur ? supabase : createAdminClient();
    const { error: updateError } = await client.from("etudes").update(changes).eq("id", id);
    if (updateError) {
      console.error("Suivi commercial non enregistré :", updateError);
      return errorResponse("L'enregistrement a échoué. Réessayez.", 500);
    }
  } catch (cause) {
    console.error("Suivi commercial non enregistré :", cause);
    return errorResponse("L'enregistrement a échoué. Réessayez.", 500);
  }
  return NextResponse.json({ majLe });
}
