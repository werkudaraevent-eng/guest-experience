import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";
import { mainWamPath } from "@/lib/routes";
import { PointGuideScreen } from "./PointGuideScreen";

/* Cara poin dihitung (24 Des 2026): the one page that explains points; Riwayat poin links to it. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/saya/bantuan/poin" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(cleanup);

describe("Cara poin dihitung", () => {
  it("lists what earns points with the numbers Admin set, where they count, and one split example", () => {
    render(<PointGuideScreen rules={{ ...DEFAULT_POINT_RULES, momenPoints: 25 }} />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Posting Momen");
    expect(text).toContain("+25 poin");
    expect(text).toContain("+10 sampai +50");
    expect(screen.getByRole("heading", { name: "Poin pribadimu" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Poin tim" })).toBeTruthy();
    expect(text).toContain("tiap anggota mendapat bagian 10 poin");
    expect(text).not.toMatch(/—|!/);
  });

  it("hides a rule Admin set to 0", () => {
    render(<PointGuideScreen rules={{ ...DEFAULT_POINT_RULES, karbonPoints: 0 }} />);
    expect(document.body.textContent).not.toContain("Mengisi Jejak karbon");
  });

  it("puts the person's own numbers first: Poin tim, the share, Misi mandiri and the total (24 Dec 2026)", () => {
    render(<PointGuideScreen rules={{ momenPoints: 20, momenCooldownMin: 60, gratitudeMin: 10, gratitudeMax: 50, karbonPoints: 30 }} figures={{ team: "CARBON", teamPoints: 1190, share: 18, mine: 60 }} />);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/Poin tim CARBON\s*1\.190/);
    expect(text).toMatch(/Bagianmu dari misi kelompok\s*18/);
    expect(text).toMatch(/Poin pribadimu dari Misi\s*78/);
    expect(mainWamPath.pointGuide).toMatch(/\/misi\/poin$/);
  });
});
