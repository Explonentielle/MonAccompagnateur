import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function redirectTo(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return redirectTo(request, "/prospection/login?erreur=1");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Petit délai pour freiner les essais en série (Supabase limite aussi le débit).
    await new Promise((resolve) => setTimeout(resolve, 600));
    return redirectTo(request, "/prospection/login?erreur=1");
  }
  return redirectTo(request, "/prospection");
}
