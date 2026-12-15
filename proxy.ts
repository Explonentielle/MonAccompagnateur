import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/prospection-auth";

/** Protège /prospection : sans session valide, redirection vers la page de connexion. */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === "/prospection/login";
  const isLogged = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (!isLogged && !isLoginPage) {
    return NextResponse.redirect(new URL("/prospection/login", request.url));
  }
  if (isLogged && isLoginPage) {
    return NextResponse.redirect(new URL("/prospection", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/prospection/:path*"],
};
