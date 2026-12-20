import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** Pages de l'espace pro accessibles sans être connecté. */
const PUBLIC_PATHS = ["/prospection/login", "/prospection/mot-de-passe-oublie"];

/**
 * Rafraîchit la session Supabase et protège l'espace pro (/prospection/…).
 * Vérification « optimiste » : chaque page revérifie l'utilisateur côté serveur.
 */
export async function proxy(request: NextRequest) {
  const { url, publishableKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isLogged = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    // On garde les cookies de session éventuellement rafraîchis.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if (!isLogged && !PUBLIC_PATHS.includes(pathname)) return redirectTo("/prospection/login");
  if (isLogged && pathname === "/prospection/login") return redirectTo("/prospection");
  return response;
}

export const config = {
  matcher: ["/prospection/:path*"],
};
