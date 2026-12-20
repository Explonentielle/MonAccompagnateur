import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Client Supabase pour les Server Components et les Route Handlers.
 * À créer à chaque requête : il lit et écrit les cookies de session de la requête en cours.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Appelé depuis un Server Component, où les cookies sont en lecture seule :
          // proxy.ts rafraîchit déjà la session à chaque requête.
        }
      },
    },
  });
}
