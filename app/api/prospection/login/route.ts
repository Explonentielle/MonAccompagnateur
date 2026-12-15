import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  checkCredentials,
  createSessionToken,
} from "@/lib/prospection-auth";

function redirectTo(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");

  const token = (await checkCredentials(email, password)) ? await createSessionToken() : null;
  if (!token) {
    // Petit délai pour freiner le brute force.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return redirectTo(request, "/prospection/login?erreur=1");
  }

  const response = redirectTo(request, "/prospection");
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/prospection",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
