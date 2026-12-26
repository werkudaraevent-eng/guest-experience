import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { summarize, type MisiView } from "@/lib/main-wam/misi/missions";
import { mainWamPath } from "@/lib/routes";
import { HistoryAction, KelompokPoin, MandiriPoin } from "./PoinRincian";
import { MisiScreen } from "./MisiScreen";

/* Rincian poin Misi (prototipe layar A dan B): the team's points, the person's estimate, and the history link. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/misi" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(cleanup);

const base: MisiView = {
  migrated: true, sample: false, items: [], summary: summarize([]), points: 120, place: null, leaderboardOpen: false, taggedIn: [],
  group: { number: 3, name: "CARBON" }, groupPoints: { total: 510, kelompok: 270, mandiri: 240 }, memberCount: 9, groupShare: 30, misiPoints: 90,
};
const rows = (card: HTMLElement) => [...card.querySelectorAll("dt")].map(dt => `${dt.textContent} ${dt.nextElementSibling?.textContent}`);

describe("tab Misi kelompok", () => {
  it("shows the team's points from Misi and my share in two rows, and links to Cara poin dihitung (24 Dec 2026)", () => {
    render(<KelompokPoin view={base} sample={false} />);
    const team = screen.getByRole("heading", { name: "Poin tim CARBON" }).closest("div")!.parentElement!;
    expect(rows(team)).toEqual(["Misi kelompok dan rata-rata misi mandiri anggota 510", "Bagianmu dari misi kelompok 30"]);
    // The long explanation moved to Bantuan.
    expect(document.body.textContent).not.toContain("Cara hitung bagianmu");
    expect(screen.getByRole("link", { name: /Cara poin dihitung/ }).getAttribute("href")).toBe(mainWamPath.pointGuide);
    expect(document.body.textContent).not.toContain("Contoh angka");
  });

  it("hides the team card without a kelompok", () => {
    render(<KelompokPoin view={{ ...base, group: null, groupPoints: null }} sample={false} />);
    expect(screen.queryByRole("heading", { name: /Poin tim/ })).toBeNull();
  });

  it("marks Mode demo's figures as sample figures", () => {
    render(<KelompokPoin view={{ ...base, sample: true }} sample />);
    expect(screen.getByText("Contoh angka")).toBeTruthy();
    expect(rows(document.body)).toContain("Misi kelompok dan rata-rata misi mandiri anggota 320");
  });
});

describe("tab Misi mandiri", () => {
  it("shows my own points from Misi and links to Cara poin dihitung", () => {
    render(<MandiriPoin view={base} sample={false} />);
    const mine = screen.getByRole("heading", { name: "Poin pribadimu dari Misi" }).closest("div")!.parentElement!;
    expect(rows(mine)).toEqual(["Misi mandiri yang berhasil 90", "Bagianmu dari misi kelompok +30", "Total 120"]);
    expect(screen.getByRole("link", { name: /Cara poin dihitung/ }).getAttribute("href")).toBe(mainWamPath.pointGuide);
  });

  it("leaves out the card for an older answer without misiPoints", () => {
    render(<MandiriPoin view={{ ...base, misiPoints: undefined }} sample={false} />);
    expect(screen.queryByRole("heading", { name: "Poin pribadimu dari Misi" })).toBeNull();
  });
});

describe("on the Misi page", () => {
  it("shows one quiet link to Cara poin dihitung, no breakdown card (24 Dec 2026)", () => {
    render(<MisiScreen view={base} />);
    expect(document.body.textContent).not.toContain("Termasuk");
    expect(within(document.body).queryByRole("heading", { name: "Poin tim CARBON" })).toBeNull();
    expect(screen.getByRole("link", { name: /Cara poin dihitung/ }).getAttribute("href")).toBe(mainWamPath.pointGuide);
  });

  it("opens Riwayat poin from an icon at the top right (24 Dec 2026)", () => {
    render(<HistoryAction />);
    expect(screen.getByRole("link", { name: "Riwayat poin" }).getAttribute("href")).toBe(mainWamPath.pointHistory);
  });
});
