import { createAdminClient } from "@/lib/supabase/admin";

type LinkType = "invite" | "recovery";

/**
 * Crée un lien d'invitation ou de réinitialisation vers /auth/confirm du site.
 * Le lien est envoyé par nos soins (Resend) : pas de modèle d'email à configurer
 * dans Supabase, ni de limite d'envoi du serveur mail par défaut.
 */
export async function createAuthLink(
  origin: string,
  type: LinkType,
  email: string,
  nom?: string,
): Promise<{ url: string; hasSignedIn: boolean } | { error: string }> {
  const admin = createAdminClient();
  const { data, error } =
    type === "invite"
      ? await admin.auth.admin.generateLink({ type, email, options: { data: nom ? { nom } : undefined } })
      : await admin.auth.admin.generateLink({ type, email });

  if (error || !data.properties?.hashed_token) return { error: error?.message ?? "Lien non généré." };

  const url = new URL("/auth/confirm", origin);
  url.searchParams.set("token_hash", data.properties.hashed_token);
  url.searchParams.set("type", type);
  url.searchParams.set("next", "/prospection/mot-de-passe");
  return { url: url.toString(), hasSignedIn: Boolean(data.user?.last_sign_in_at) };
}
