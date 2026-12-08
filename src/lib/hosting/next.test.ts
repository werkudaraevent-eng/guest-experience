import { describe, expect, it } from "vitest";
import { safeHostingNext } from "./next";

describe("where signing in leads back to", () => {
  it("takes the app's own pages", () => {
    expect(safeHostingNext("/hosting")).toBe("/hosting");
    expect(safeHostingNext("/hosting/riwayat?x=1")).toBe("/hosting/riwayat?x=1");
  });
  it("refuses another site, another app, a sign-in page, dot segments and anything encoded", () => {
    for (const bad of ["https://evil.test", "//evil.test", "/coffee", "/hosting/masuk", "/hosting/../admin", "/hosting/%2e%2e/admin", "/hosting\\evil", "/hostingx", "", null, undefined]) expect(safeHostingNext(bad as string | null)).toBeNull();
  });
});
