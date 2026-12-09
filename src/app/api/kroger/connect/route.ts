import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, krogerConfigured, krogerRedirectUri } from "@/lib/kroger";

/** Starts Kroger sign-in. A random `state` in a short-lived cookie ties the callback to this browser. */
export function GET(req: NextRequest) {
  if (!krogerConfigured()) return NextResponse.redirect(new URL("/groceries/kroger", req.url));
  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(krogerRedirectUri(req.nextUrl.origin), state));
  res.cookies.set("kroger_state", state, {
    httpOnly: true,
    secure: req.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/api/kroger",
    maxAge: 600,
  });
  return res;
}
