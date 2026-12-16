import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie. Signed-out visitors see the intro page at "/"
// and are sent to /login for everything else.
export async function proxy(request: NextRequest) {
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
