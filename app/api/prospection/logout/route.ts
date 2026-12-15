import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/prospection-auth";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/prospection/login", request.url), 303);
  response.cookies.set(SESSION_COOKIE, "", { path: "/prospection", maxAge: 0 });
  return response;
}
