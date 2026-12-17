import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SOURCE_COOKIE, SOURCE_MAX_AGE, sourceFromRequest } from "@/lib/source";

// Refreshes the Supabase session cookie. Signed-out visitors see the intro page at "/"
// and are sent to /login for everything else.
export async function proxy(request: NextRequest) {
  return withSignupSource(request, await route(request));
}

async function route(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() verifies the JWT locally (cached signing keys) instead of a
  // network round-trip to Supabase on every navigation.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ?? null;

  const path = request.nextUrl.pathname;
  // Stripe's webhook has no session; it's verified by its signature instead.
  if (path === "/api/stripe/webhook") return response;
  // Pages only for signed-out visitors (signed-in users are sent home).
  const isEntryPage = path.startsWith("/login") || path.startsWith("/welcome");
  // Reachable either way: the link handler for emailed sign-in / password-reset links,
  // shared recipe links (/r/<token>), which show a preview to signed-out visitors, and
  // household invite links (/join/<code>).
  const isOpenPage =
    isEntryPage || path.startsWith("/auth/") || path.startsWith("/r/") || path.startsWith("/join/") || path.startsWith("/gift/") ||
    path === "/terms" || path === "/privacy";

  if (!user) {
    // Signed-out visitors to the front door see the intro page (the URL stays "/").
    if (path === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/welcome";
      const rewrite = NextResponse.rewrite(url);
      response.cookies.getAll().forEach((c) => rewrite.cookies.set(c));
      return rewrite;
    }
    if (!isOpenPage) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
  } else if (isEntryPage) {
    // Signed-in users never see the intro or login pages.
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

/**
 * First visit from an ad or another site: remember where it came from (first touch wins), so the
 * household created at sign-up can record it. Only for signed-out page visits.
 */
function withSignupSource(request: NextRequest, response: NextResponse) {
  if (request.method !== "GET" || request.cookies.has(SOURCE_COOKIE)) return response;
  if (request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"))) return response;
  const src = sourceFromRequest(request.nextUrl, request.headers.get("referer"), request.nextUrl.hostname);
  if (src) {
    response.cookies.set(SOURCE_COOKIE, JSON.stringify(src), {
      httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: SOURCE_MAX_AGE,
    });
  }
  return response;
}
