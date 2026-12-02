import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import config from "../../../next.config";
import { config as proxyConfig } from "../../proxy";
import { photographerPortalApi, photographerPortalPath } from "@/lib/routes";

/*
 * The photographers' portal is public and sits outside Main WAM: reachable without signing in, not behind the Main WAM gate, with
 * no app frame, never indexed, and its address carries a secret (no referrer, no cache).
 */

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const LINK = `fg_${"A".repeat(43)}`;

describe("the photographers' portal address", () => {
  it("is /wam2026/fotografer/<link>, served from its own page before the general /wam2026 rule", async () => {
    const rewrites = await config.rewrites!();
    const before = Array.isArray(rewrites) ? [] : rewrites.beforeFiles ?? [];
    const own = before.findIndex(rule => rule.source === "/wam2026/fotografer/:link");
    const general = before.findIndex(rule => rule.source === "/wam2026/:path*");
    expect(own).toBeGreaterThanOrEqual(0);
    expect(before[own].destination).toBe("/fotografer/:link");
    expect(own).toBeLessThan(general);
    expect(photographerPortalPath(LINK)).toBe(`/wam2026/fotografer/${LINK}`);
  });

  it("gives the link no referrer, no cache and no index, at both addresses", async () => {
    const headers = await config.headers!();
    for (const source of ["/wam2026/fotografer/:link", "/fotografer/:link"]) {
      const rule = headers.find(item => item.source === source);
      expect(rule, source).toBeTruthy();
      const keys = Object.fromEntries(rule!.headers.map(header => [header.key, header.value]));
      expect(keys["Referrer-Policy"]).toBe("no-referrer");
      expect(keys["Cache-Control"]).toContain("no-store");
      expect(keys["X-Robots-Tag"]).toContain("noindex");
    }
  });

  it("is not behind the admin proxy and never redirected to a sign-in", () => {
    for (const path of [photographerPortalPath(LINK), `/fotografer/${LINK}`, photographerPortalApi.start(LINK)]) {
      const matched = proxyConfig.matcher.some(pattern => new RegExp(`^${pattern.replace(":path*", ".*")}$`).test(path));
      expect(matched, path).toBe(false);
    }
  });

  it("has its API under /api/fotografer/<link>, not under the Main WAM APIs that need a session", () => {
    expect(photographerPortalApi.photos(LINK)).toBe(`/api/fotografer/${LINK}/foto`);
    expect(photographerPortalApi.start(LINK)).toBe(`/api/fotografer/${LINK}/unggah`);
    expect(photographerPortalApi.confirm(LINK)).toBe(`/api/fotografer/${LINK}/simpan`);
    expect(photographerPortalApi.photo(LINK, "id")).toBe(`/api/fotografer/${LINK}/foto/id`);
  });
});

describe("the portal page", () => {
  const page = read("./[token]/page.tsx");
  const notFound = read("./[token]/not-found.tsx");

  it("does not use the Main WAM gate or its frame", () => {
    for (const source of [page, notFound]) {
      expect(source).not.toMatch(/requireMainWamPage|requireModulePage|requireActionPage|MainWamShell|SignInFirst/);
    }
  });

  it("is never indexed and sends no referrer", () => {
    for (const source of [page, notFound]) { expect(source).toContain("index: false"); expect(source).toContain('referrer: "no-referrer"'); }
  });

  it("turns every link it cannot use into the same 404 page", () => {
    expect(page.match(/notFound\(\)/g)?.length).toBeGreaterThanOrEqual(3);
    expect(notFound).toContain("InvalidLink");
  });

  it("shows the Main WAM theme without its pictures (the page is public)", () => {
    expect(page).toContain("images: null");
    expect(notFound).toContain("images: null");
  });
});
