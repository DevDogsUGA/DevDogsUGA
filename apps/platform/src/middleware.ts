import { isHiddenRoute } from "~/config/hiddenRoutes";
import { NextResponse, type NextRequest } from "next/server";
import { applySecurityHeaders } from "@devdogsuga/sdk/headers";
import { platformSecurityHeaders } from "~/lib/securityHeaders";
import { isDashboardApiRoute } from "~/config/dashboardApiRoutes";
import { updateSession } from "~/supabase/proxy";
import { hasSessionCookie } from "~/supabase/sessionCookie";

export async function middleware(request: NextRequest) {
  if (isHiddenRoute(request.nextUrl.pathname)) {
    const response = NextResponse.rewrite(
      new URL("/rollback-not-found", request.url),
      { status: 404 },
    );
    applySecurityHeaders(response.headers, platformSecurityHeaders());
    return response;
  }
  // Middleware leaves the request alone wherever it can, because vinext serves
  // a page from the shared cache only when middleware changed no request
  // header. So there is no CSP nonce here: pages render without one and the
  // Worker entry stamps a fresh one onto every response at the edge
  // (`cloudflare/nonce.ts`).
  //
  // Dashboard layouts read this carrier for the sign-in callback and the
  // refused section. Dashboard pages are per-user, so the request header
  // deliberately bypasses vinext's shared page cache.
  const wantsRequestPath = /^\/dashboard(\/|$)/.test(request.nextUrl.pathname);
  const requestPath = request.nextUrl.pathname + request.nextUrl.search;

  // A visitor with no session cookie goes to sign-in here, with a real 307.
  // The dashboard layout's `requireDashboard()` redirect runs inside the site
  // layout's page <Suspense>, after the chrome has flushed, so vinext can only
  // send it as a 200 with a meta refresh. That fallback still covers a cookie
  // that turns out to hold no valid session. Route handlers under /dashboard
  // and server actions (POSTs to a page) answer signed-out callers themselves;
  // a 307 would replay an action's POST against /auth.
  if (
    wantsRequestPath &&
    (request.method === "GET" || request.method === "HEAD") &&
    !hasSessionCookie(request) &&
    !isDashboardApiRoute(request.nextUrl.pathname)
  ) {
    const response = NextResponse.redirect(
      new URL(
        `/auth?callbackPath=${encodeURIComponent(requestPath)}`,
        request.url,
      ),
      307,
    );
    applySecurityHeaders(response.headers, platformSecurityHeaders());
    return response;
  }

  if (wantsRequestPath) {
    request.headers.set("x-request-path", requestPath);
  }

  const response = await updateSession(request, {
    forwardRequest: wantsRequestPath,
  });
  // Authoritative header application -- see @devdogsuga/sdk/headers'
  // `applySecurityHeaders` doc comment for why this, not just next.config.ts's
  // `headers()`: that mechanism drops these headers on `/` specifically
  // (reproduced against a real `vinext build` + `wrangler dev` serve),
  // apparently because `/` is the one route with no `Set-Cookie` on its
  // response and so routes through vinext's CDN/cache response-stage
  // reconciliation instead of the plain per-request header merge every
  // cookied route gets. Middleware-set headers go through a separate,
  // earlier merge that survives that reconciliation. next.config.ts's
  // `headers()` stays wired too -- vinext skips re-setting a header
  // middleware already set, so this is not a duplicate -- as a fallback for
  // routes outside this middleware's matcher (static assets, images).
  //
  // The CSP set here has no nonce. On an HTML response the Worker entry
  // replaces it with one that matches the nonce it stamps.
  applySecurityHeaders(response.headers, platformSecurityHeaders());
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
