import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LangProvider } from "@/components/main-wam/i18n";
import { closedToNavigator } from "@/lib/main-wam/navigator-pages";
import type { TeamPointSources } from "@/lib/main-wam/poin-kelompok";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { TeamPointsScreen } from "./TeamPointsScreen";

/* Poin kelompok (29 Des 2026): what counts in full for the team, and what counts as the members' average. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/saya/kelompok/poin" }));
afterEach(cleanup);

const ALL: TeamPointSources = {
  bingo: { size: 4, cell: { min: 75, max: 150 }, line: 100, full: 500, max: 3300 }, rides: { min: 100, max: 300 }, free: { points: 50, max: 5 }, karaoke: { max: 1000, bodWeight: 60 },
  olympics: [300, 200, 100],
  votes: [{ title: "Vote contoh", max: 1000 }], missionTeam: { min: 40, max: 200 }, missionOwn: { min: 40, max: 40 },
  train: [{ title: "Guess the Spot", person: false, max: 550 }], momen: true, karbon: 30,
};
const NONE: TeamPointSources = { bingo: null, rides: null, free: null, karaoke: null, votes: [], olympics: null, missionTeam: null, missionOwn: null, train: [], momen: false, karbon: 0 };
const list = (name: string) => [...screen.getByRole("region", { name }).querySelectorAll("ul > li")].map(item => [...item.querySelectorAll("b, small, svg + span + span")].map(part => part.textContent));

describe("Poin kelompok", () => {
  it("lists what counts in full and what is averaged, with Admin's numbers", async () => {
    render(<TeamPointsScreen sources={ALL} />);
    expect(list("Dikerjakan bersama")).toEqual([
      ["BNS Bingo Thriller", "75 sampai 150 tiap misi foto, 100 tiap garis, 500 papan penuh", "Sampai 3.300"],
      ["Jatim Park Time Bank Race", "Tiap wahana, dihitung satu kali", "100 sampai 300"],
      ["Wahana di luar daftar", "Tiap wahana lain di BNS dan Jatim Park 1, sampai 5 di tiap tempat", "50"],
      ["Werkudara Got Talent: Karaoke Night", "Nilai BOD 60%, nilai peserta 40%", "Sampai 1.000"],
      ["Vote contoh", "Dari hasil vote", "Sampai 1.000"],
      ["Gelanggang Nusantara", "Juara umum 1, 2, 3 dari semua cabang: 300, 200, 100", "Sampai 300"],
      ["Misi kelompok", "Tiap misi, cukup satu orang mengirim", "40 sampai 200"],
    ]);
    expect(list("Dikerjakan sendiri")).toEqual([
      ["Guess the Spot", "Tiap orang", "Sampai 550"],
      ["Misi mandiri", "Tiap misi, tiap orang", "40"],
      ["Momen", "Posting, Instan, rasa syukur, reaksi, dan komentar"],
      ["Jejak karbon", "Sekali tiap orang", "30"],
    ]);
    // The pictures' sums are worked out, never typed: one ride plus the average of 8 players in a team of 10.
    expect(screen.getByRole("region", { name: "Dari kegiatan jadi poin tim" }).textContent).toContain("300 + 400 = 700");
    expect(screen.getByRole("region", { name: "Dikerjakan bersama" }).textContent).toContain("4 foto disetujui+400Jadi 1 garis+100Masuk ke tim+500");
    expect(screen.getByRole("region", { name: "Tim 9 dan 10 orang setara" }).textContent).toMatch(/4\.500 : 9\+500.*5\.000 : 10\+500/);
    expect(document.body.textContent).not.toMatch(/[—–!…]|klasemen|peringkat|\{/i);
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
  });

  it("leaves out what earns nothing, and still shows the flow", () => {
    render(<TeamPointsScreen sources={NONE} />);
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Supaya poin tim naik" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Dari kegiatan jadi poin tim" })).toBeTruthy();
  });

  it("is a detail screen that goes back to Panduan dan bantuan, closed to a Navigator, in both languages", () => {
    expect(mainWamScreen(mainWamPath.teamPoints)).toMatchObject({ tab: "saya", level: "detail", title: "Poin kelompok", back: { title: "Panduan dan bantuan" } });
    expect(closedToNavigator(mainWamPath.teamPoints)).toBe(true);
    render(<LangProvider lang="en"><TeamPointsScreen sources={ALL} /></LangProvider>);
    expect(list("Done together")[6]).toEqual(["Team mission", "Each mission, one person sends it", "40 to 200"]);
    expect(document.body.textContent).not.toMatch(/[—–!…{]/);
  });
});
