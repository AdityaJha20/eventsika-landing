import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedAdmin } from "@/lib/backend/auth/admin-access";

// Blocked admin pages get the site's ordinary 404 (no redirect), so /admin is
// indistinguishable from any unknown URL and never points at the login page.
// "~" can never be a valid ADMIN_ENTRY_SLUG, so /[slug] always 404s it exactly like an unknown URL.
function notFoundResponse(request: NextRequest) {
  return NextResponse.rewrite(new URL("/~not-found", request.url), { status: 404 });
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Explicit exemptions: the login endpoint must be reachable to authenticate, and
  // logout only ends the caller's own session. Both validate requests themselves.
  if (pathname === "/api/admin/auth/login" || pathname === "/api/admin/auth/logout") {
    return NextResponse.next({
      request: {
        headers: request.headers,
      },
    });
  }

  const isApiAdmin = pathname.startsWith("/api/admin/");

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!url || !publishableKey) {
    if (isApiAdmin) {
      return NextResponse.json(
        { success: false, error: "Authentication service unavailable." },
        { status: 503 }
      );
    }
    return notFoundResponse(request);
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Verify authenticated user session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Server-controlled app_metadata.role === "admin" AND owner allowlist (same rule as server code)
  if (!isAuthorizedAdmin(user)) {
    if (isApiAdmin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Administrator privileges required." },
        { status: 401 }
      );
    }
    return notFoundResponse(request);
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
