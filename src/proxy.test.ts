import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { adminAuthConfig, SESSION_COOKIE, signPersonSession, signSession } from "./lib/admin-token";
import { PRA_WAM_COOKIE, signPraWamSession } from "./lib/pra-wam/session-token";
import { setWamTakeoverForTests } from "./lib/server/wam-takeover-state";
import { config as proxyConfig, proxy } from "./proxy";

const env = { ADMIN_PASSWORD: "correct horse battery", ADMIN_SESSION_SECRET: "s".repeat(32), WAM_SESSION_SECRET: "w".repeat(32) };
const request = (path: string, cookie?: string, name = SESSION_COOKIE, extraHeaders?: Record<string, string>) =>
  new NextRequest(`http://localhost:3000${path}`, { headers: { ...(cookie ? { cookie: `${name}=${cookie}` } : {}), ...extraHeaders } });

describe("proxy", () => {
  beforeEach(() => { vi.stubEnv("ADMIN_PASSWORD", env.ADMIN_PASSWORD); vi.stubEnv("ADMIN_SESSION_SECRET", env.ADMIN_SESSION_SECRET); vi.stubEnv("WAM_SESSION_SECRET", env.WAM_SESSION_SECRET); setWamTakeoverForTests(false); });
  afterEach(() => { vi.unstubAllEnvs(); setWamTakeoverForTests(null); });

  it("covers admin pages, admin APIs, and /wam handover paths", () => {
    expect(proxyConfig.matcher).toEqual(["/admin/:path*", "/api/admin/:path*", "/wam", "/wam/:path*", "/wam2026", "/wam2026/((?!fotografer/).*)"]);
  });

  it("redirects pages without a session to login, keeping the destination", async () => {
    const response = await proxy(request("/admin/events/abc?tab=1"));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/admin/login");
    expect(location.searchParams.get("next")).toBe("/admin/events/abc?tab=1");
    expect(new URL((await proxy(request("/admin"))).headers.get("location")!).search).toBe("");
  });

  it("answers APIs without a session with 401", async () => {
    const response = await proxy(request("/api/admin/events"));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ ok: false });
  });

  it("lets a valid session and the login page through", async () => {
    const token = signSession(adminAuthConfig(env)!);
    expect((await proxy(request("/admin", token))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/api/admin/events", token))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/admin/login"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/admin", "v1.1.bad"))).status).toBe(307);
  });

  it("lets a personal admin through and passes the path on, replacing any the browser sent", async () => {
    const token = signPersonSession(adminAuthConfig(env)!, "0b6f3c1e-8a1d-4c4a-9f00-0d8e2b7a1c11", 1);
    const asked = new NextRequest("http://localhost:3000/admin/wam/akun", { headers: { cookie: `${SESSION_COOKIE}=${token}`, "x-wk-admin-path": "/admin" } });
    const response = await proxy(asked);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-request-x-wk-admin-path")).toBe("/admin/wam/akun");
  });

  it("lets a valid employee SSO session through to admin and sets the path header", async () => {
    const sso = signPraWamSession(env.WAM_SESSION_SECRET, { employeeId: "0b6f3c1e-8a1d-4c4a-9f00-0d8e2b7a1c11", version: 1 });
    const response = await proxy(request("/admin/coffee", sso, PRA_WAM_COOKIE));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-request-x-wk-admin-path")).toBe("/admin/coffee");
    expect((await proxy(request("/api/admin/coffee/queue", sso, PRA_WAM_COOKIE))).headers.get("x-middleware-next")).toBe("1");
  });

  it("stays locked when the password is not configured", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    const token = signSession(adminAuthConfig(env)!);
    const sso = signPraWamSession(env.WAM_SESSION_SECRET, { employeeId: "0b6f3c1e-8a1d-4c4a-9f00-0d8e2b7a1c11", version: 1 });
    expect((await proxy(request("/api/admin/events", token))).status).toBe(503);
    expect((await proxy(request("/admin", token))).status).toBe(307);
    expect((await proxy(request("/admin", sso, PRA_WAM_COOKIE))).status).toBe(307);
  });

  it("leaves /wam and /wam2026 untouched when Pra WAM replacement is off", async () => {
    setWamTakeoverForTests(false);
    expect((await proxy(request("/wam"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/wam/book"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/wam2026/agenda"))).headers.get("x-middleware-next")).toBe("1");
  });

  it("serves WAM 2026 at /wam, hides Pra WAM pages, redirects /wam2026 -> /wam, and rewrites next-url for sheets when replacement is active", async () => {
    setWamTakeoverForTests(true);

    const home = await proxy(request("/wam"));
    expect(home.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/wam/acara");

    const sheetNav = await proxy(request("/wam/agenda/sess-1", undefined, SESSION_COOKIE, { "next-url": "/wam" }));
    expect(sheetNav.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/wam/acara/agenda/sess-1");
    expect(sheetNav.headers.get("x-middleware-request-next-url")).toBe("/wam/acara");

    const oldTestPath = await proxy(request("/wam2026/momen?tab=foto"));
    expect(oldTestPath.status).toBe(307);
    expect(oldTestPath.headers.get("location")).toBe("http://localhost:3000/wam/momen?tab=foto");

    const praBook = await proxy(request("/wam/book"));
    expect(praBook.status).toBe(307);
    expect(praBook.headers.get("location")).toBe("http://localhost:3000/booking/ruangan");

    const praSettings = await proxy(request("/wam/settings"));
    expect(praSettings.status).toBe(307);
    expect(praSettings.headers.get("location")).toBe("http://localhost:3000/wam/saya/pengaturan");

    // Shared routes stay intact.
    expect((await proxy(request("/wam/login"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/wam/kuesioner"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(request("/wam/sw.js"))).headers.get("x-middleware-next")).toBe("1");
  });
});
