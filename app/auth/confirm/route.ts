import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_TYPES: EmailOtpType[] = ["invite", "recovery"];

/** N'accepte qu'un chemin interne (pas de redirection vers un autre site). */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/prospection";
}

/**
 * Lien reçu par email (invitation ou mot de passe oublié) : valide le jeton,
 * ouvre la session, puis renvoie vers le choix du mot de passe.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = ALLOWED_TYPES.find((allowed) => allowed === searchParams.get("type"));

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(safeNext(searchParams.get("next")), request.url), 303);
  }
  return NextResponse.redirect(new URL("/prospection/login?erreur=lien", request.url), 303);
}
