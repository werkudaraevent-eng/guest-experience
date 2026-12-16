import { NextResponse, type NextRequest } from "next/server";
import { adminAuthConfig, readSession, SESSION_COOKIE } from "@/lib/admin-token";
import { ADMIN_PATH_HEADER } from "@/lib/admin-access";
import { resolveWamTakeoverAction, rewriteNextUrlForTakeover } from "@/lib/main-wam/takeover";
import { PRA_WAM_COOKIE, praWamSecret, verifyPraWamSession } from "@/lib/pra-wam/session-token";
import { isPraWamReplaced } from "@/lib/server/wam-takeover-state";

const WAM_PASSTHROUGH_EXACT = new Set([
  "/wam/login",
  "/wam/forgot-password",
  "/wam/reset-password",
  "/wam/new-password",
  "/wam/manifest.webmanifest",
  "/wam/opengraph-image",
  "/wam2026/opengraph-image",
]);
const FILE_EXT = /\.[a-z0-9]+$/i;

function shouldFastExitWam(pathname: string): boolean {
  if (WAM_PASSTHROUGH_EXACT.has(pathname)) return true;
  if (pathname === "/wam/acara" || pathname.startsWith("/wam/acara/")) return true;
  if (pathname.startsWith("/wam/") && FILE_EXT.test(pathname)) return true;
  return false;
}

async function handleWamTakeoverProxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const takeover = await isPraWamReplaced();
  const action = resolveWamTakeoverAction(pathname, search, takeover);
  if (action.kind === "next") return NextResponse.next();
  if (action.kind === "redirect") {
    return NextResponse.redirect(new URL(action.destination, request.url));
  }
  const rewrittenNextUrl = rewriteNextUrlForTakeover(request.headers.get("next-url"));
  if (!rewrittenNextUrl) {
    return NextResponse.rewrite(new URL(action.destination, request.url));
  }
  const forwarded = new Headers(request.headers);
  forwarded.set("next-url", rewrittenNextUrl);
  return NextResponse.rewrite(new URL(action.destination, request.url), { request: { headers: forwarded } });
}

// First gate for the admin area, plus runtime WAM 2026 takeover of /wam when activated.
// Keep /admin and /api/admin synchronous (returning NextResponse directly) so synchronous
// callers/tests stay deterministic; /wam paths only inspect takeover state asynchronously when needed.
export function proxy(request: NextRequest): NextResponse | Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/wam" || pathname.startsWith("/wam/") || pathname === "/wam2026" || pathname.startsWith("/wam2026/")) {
    if (shouldFastExitWam(pathname)) return NextResponse.next();
    return handleWamTakeoverProxy(request);
  }
  if (pathname === "/admin/login") return NextResponse.next();
  const config = adminAuthConfig();
  const hasAdminCookie = !!readSession(config, request.cookies.get(SESSION_COOKIE)?.value);
  const hasSsoCookie = !!config && !!verifyPraWamSession(praWamSecret(), request.cookies.get(PRA_WAM_COOKIE)?.value);
  if (hasAdminCookie || hasSsoCookie) {
    const forwarded = new Headers(request.headers);
    forwarded.set(ADMIN_PATH_HEADER, pathname);
    return NextResponse.next({ request: { headers: forwarded } });
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { ok: false, message: config ? "Sesi berakhir. Masuk kembali sebelum melanjutkan." : "Login admin belum disiapkan. Isi ADMIN_PASSWORD dan ADMIN_SESSION_SECRET pada server." },
      { status: config ? 401 : 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const login = new URL("/admin/login", request.url);
  if (pathname !== "/admin") login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/wam", "/wam/:path*", "/wam2026", "/wam2026/((?!fotografer/).*)"],
};
