import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Client « administrateur » (clé secrète) : contourne les règles d'accès.
 * Réservé aux Route Handlers, après vérification des droits de l'appelant.
 * Ne jamais l'importer dans un composant client.
 */
export function createAdminClient() {
  const { url } = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) throw new Error("SUPABASE_SECRET_KEY manquante : invitations et réinitialisations impossibles.");

  return createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
