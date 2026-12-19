import { describe, expect, it } from "vitest";
import config from "../../../next.config";

type Rule = { source: string; destination: string };

const beforeFiles = async (): Promise<Rule[]> => {
  const rewrites = await config.rewrites!();
  // A plain array would be afterFiles, tried after the folders: /wam2026/... must be rewritten first.
  expect(Array.isArray(rewrites)).toBe(false);
  return (rewrites as { beforeFiles: Rule[] }).beforeFiles;
};

/*
 * 19 Des 2026, the owner's decision: /wam2026 serves the dummy WAM 2026 app (src/app/dev-preview/wam2026-ui) instead of
 * the real app (src/app/wam/acara). The real app's sign-in page and share image keep their address so people can sign in.
 */
describe("/wam2026 rewrites", () => {
  it("send the app and the admin to the dummy app, the screen list to its index", async () => {
    const rules = await beforeFiles();
    expect(rules).toContainEqual({ source: "/wam2026", destination: "/dev-preview/wam2026-ui/app" });
    expect(rules).toContainEqual({ source: "/wam2026/:path*", destination: "/dev-preview/wam2026-ui/app/:path*" });
    expect(rules).toContainEqual({ source: "/wam2026/admin", destination: "/dev-preview/wam2026-ui/admin" });
    expect(rules).toContainEqual({ source: "/wam2026/admin/:path*", destination: "/dev-preview/wam2026-ui/admin/:path*" });
    expect(rules).toContainEqual({ source: "/wam2026/daftar-layar", destination: "/dev-preview/wam2026-ui" });
  });

  it("keep the real sign-in page, the share image and the photographers' page ahead of the general rule", async () => {
    const rules = await beforeFiles();
    const at = (source: string) => rules.findIndex(rule => rule.source === source);
    const general = at("/wam2026/:path*");
    const kept: Rule[] = [
      { source: "/wam2026/masuk", destination: "/wam/acara/masuk" },
      { source: "/wam2026/masuk/:path*", destination: "/wam/acara/masuk/:path*" },
      { source: "/wam2026/opengraph-image", destination: "/wam/acara/opengraph-image" },
      { source: "/wam2026/fotografer/:link", destination: "/fotografer/:link" },
      { source: "/wam2026/admin/:path*", destination: "/dev-preview/wam2026-ui/admin/:path*" },
      { source: "/wam2026/daftar-layar", destination: "/dev-preview/wam2026-ui" },
    ];
    for (const rule of kept) {
      expect(rules, rule.source).toContainEqual(rule);
      expect(at(rule.source), rule.source).toBeLessThan(general);
    }
  });

  it("leave the old /wam/acara redirect to /wam2026", async () => {
    const redirects = await config.redirects!();
    expect(redirects).toContainEqual(expect.objectContaining({ source: "/wam/acara", destination: "/wam2026" }));
    expect(redirects).toContainEqual(expect.objectContaining({ source: "/wam/acara/:path*", destination: "/wam2026/:path*" }));
  });
});
