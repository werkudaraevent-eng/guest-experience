import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { summarize, type MisiView } from "@/lib/main-wam/misi/missions";
import { mainWamPath } from "@/lib/routes";
import { KelompokPoin, MandiriPoin } from "./PoinRincian";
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
  it("shows the team's points, the estimate of my points and how my share is counted", () => {
    render(<KelompokPoin view={base} sample={false} />);
    const team = screen.getByRole("heading", { name: "Poin tim CARBON" }).closest("div")!.parentElement!;
    expect(rows(team)).toEqual(["Misi kelompok yang berhasil 270", "Misi mandiri semua anggota +240", "Poin tim dari Misi 510"]);
    expect(team.textContent).toContain("Poin ini masuk ke Klasemen WAM bersama poin game.");
    const flow = screen.getByRole("group", { name: "Bagianmu 30 ditambah misi mandirimu 90 sama dengan poin pribadimu 120" });
    expect(flow.textContent).toContain("bagianmu dari misi kelompok");
    expect(document.body.textContent).toContain("Cara hitung bagianmu: poin misi kelompok 270 dibagi rata ke 9 anggota, jadi 30 per orang. Misi mandiri tidak ikut dibagi, tetap utuh milik yang mengerjakan.");
    expect(screen.getByRole("link", { name: /Riwayat poin/ }).getAttribute("href")).toBe(mainWamPath.pointHistory);
    expect(document.body.textContent).not.toContain("Contoh angka");
  });

  it("hides the team card without a kelompok and the estimate without a member count, keeping the history link", () => {
    render(<KelompokPoin view={{ ...base, group: null, groupPoints: null }} sample={false} />);
    expect(screen.queryByRole("heading", { name: /Poin tim/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Riwayat poin/ })).toBeTruthy();
    cleanup();
    render(<KelompokPoin view={{ ...base, memberCount: undefined }} sample={false} />);
    expect(screen.getByRole("heading", { name: "Poin tim CARBON" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Perkiraan poinmu dari Misi" })).toBeNull();
  });

  it("marks Mode demo's figures as sample figures", () => {
    render(<KelompokPoin view={{ ...base, sample: true }} sample />);
    expect(screen.getByText("Contoh angka")).toBeTruthy();
    expect(document.body.textContent).toContain("poin misi kelompok 180 dibagi rata ke 10 anggota, jadi 18 per orang");
  });
});

describe("tab Misi mandiri", () => {
  it("shows my own points and that a Misi mandiri counts twice", () => {
    render(<MandiriPoin view={base} sample={false} />);
    const mine = screen.getByRole("heading", { name: "Poin pribadimu" }).closest("div")!.parentElement!;
    expect(rows(mine)).toEqual(["Misi mandiri yang berhasil 90", "Bagianmu dari misi kelompok +30", "Poin pribadi dari Misi 120"]);
    const twice = screen.getByRole("group", { name: "90 poin utuh untukmu, dan 90 poin ikut menambah poin tim CARBON" });
    expect(twice.textContent).toContain("ikut menambah poin tim CARBON");
    expect(document.body.textContent).toContain("Poin pribadimu dipakai untuk Peringkat Misi dan poin WLM.");
    expect(screen.getByRole("link", { name: /Riwayat poin/ }).getAttribute("href")).toBe(mainWamPath.pointHistory);
  });

  it("leaves out the team box without a kelompok, and the cards for an older answer without misiPoints", () => {
    render(<MandiriPoin view={{ ...base, group: null }} sample={false} />);
    expect(screen.getByRole("heading", { name: "Poin pribadimu" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Poin mandiri dihitung dua kali" })).toBeNull();
    cleanup();
    render(<MandiriPoin view={{ ...base, misiPoints: undefined }} sample={false} />);
    expect(screen.queryByRole("heading", { name: "Poin pribadimu" })).toBeNull();
    expect(screen.getByRole("link", { name: /Riwayat poin/ })).toBeTruthy();
  });
});

describe("on the Misi page", () => {
  it("replaces the old 'Termasuk' captions with the cards", () => {
    render(<MisiScreen view={base} />);
    expect(document.body.textContent).not.toContain("Termasuk");
    const page = document.body;
    expect(within(page).getByRole("heading", { name: "Poin tim CARBON" })).toBeTruthy();
    expect(within(page).getByRole("link", { name: /Riwayat poin/ })).toBeTruthy();
  });
});
