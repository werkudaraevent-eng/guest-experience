import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LangProvider } from "@/components/main-wam/i18n";
import { olympicsResults, type OlympicsResults } from "@/lib/main-wam/nilai";
import type { SportPlay } from "@/lib/main-wam/lomba";
import { closedToNavigator } from "@/lib/main-wam/navigator-pages";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { OlympicsResultsScreen } from "./OlympicsResultsScreen";

/* Gelanggang Nusantara on a participant's phone. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/olympics" }));
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const team = (number: number) => ({ id: `g${number}`, number, name: `Tim ${number}` });
const results = (basket: [string | null, string | null, string | null]): OlympicsResults => olympicsResults([1, 2, 3, 4, 5, 6].map(team), [{ id: "badminton", name: "Badminton", winners: ["g2", "g5", "g1"] }, { id: "basket", name: "Basket", winners: basket }]);
const start = results([null, null, null]);
const medals = () => within(screen.getByRole("table", { name: "Tabel medali" })).getAllByRole("row").slice(1).map(row => [...row.children].map(cell => cell.textContent).join(" "));
const rows = (sport: string) => within(screen.getByRole("region", { name: sport })).queryAllByRole("listitem").map(item => item.textContent);

describe("Gelanggang Nusantara", () => {
  it("shows the juara of each sport, says which has none yet, and the medal table so far", async () => {
    vi.useRealTimers();
    const { container } = render(<main><OlympicsResultsScreen initial={start} /></main>);
    expect(rows("Badminton")).toEqual(["Juara 1Tim 2", "Juara 2Tim 5", "Juara 3Tim 1"]);
    expect(within(screen.getByRole("region", { name: "Basket" })).getByText("Belum ada hasil")).toBeTruthy();
    expect(within(screen.getByRole("table", { name: "Tabel medali" })).getAllByRole("columnheader").map(head => head.textContent || head.querySelector("[aria-label]")?.getAttribute("aria-label"))).toEqual(["Pos", "Kelompok", "Emas", "Perak", "Perunggu", "Nilai"]);
    expect(medals()).toEqual(["1 Tim 2 1 0 0 3", "2 Tim 5 0 1 0 2", "3 Tim 1 0 0 1 1", " Tim 3 0 0 0 0", " Tim 4 0 0 0 0", " Tim 6 0 0 0 0"]);
    expect(screen.getByText("Sementara, 1 dari 2 cabang selesai")).toBeTruthy();
    expect(screen.getByText(/Nilai medali ini bukan poin Klasemen/)).toBeTruthy();
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false } } });
    expect(violations.map(item => item.id)).toEqual([]);
  });

  it("shows the next sport by itself, and keeps what it has when a read fails", async () => {
    const next = results(["g5", "g3", "g2"]);
    const mock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, data: next }) }) as unknown as Response);
    vi.stubGlobal("fetch", mock);
    render(<OlympicsResultsScreen initial={start} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(41_000); });
    expect(mock).toHaveBeenCalledWith(mainWamApi.olympicsResults, expect.anything());
    expect(rows("Basket")[0]).toBe("Juara 1Tim 5");
    expect(medals().slice(0, 3)).toEqual(["1 Tim 5 1 1 0 5", "2 Tim 2 1 0 1 4", "3 Tim 3 0 1 0 2"]);
    expect(screen.getByText("Semua cabang selesai. Juara umum: Tim 5")).toBeTruthy();
    mock.mockRejectedValue(new Error("offline"));
    await act(async () => { await vi.advanceTimersByTimeAsync(41_000); });
    expect(screen.getByText("Belum bisa memuat hasil terbaru. Dicoba lagi otomatis.")).toBeTruthy();
    expect(rows("Basket")[0]).toBe("Juara 1Tim 5");
  });

  it("shows a match being played with its clock going on, asks more often then, and the standings of that sport", async () => {
    vi.setSystemTime(1_000_000);
    const teams = [1, 2, 3, 4, 5, 6].map(team);
    const pools: SportPlay["pools"] = [["g1", "g2", "g3"], ["g4", "g5", "g6"]];
    const live = (marks: number[]): OlympicsResults => ({ now: 5_000_000, ...olympicsResults(teams, [{ id: "badminton", name: "Badminton", winners: [null, null, null], play: { pools, bouts: {
      a1: { rev: 1, teams: ["g1", "g2"], marks: [15, 9], elapsed: 0, at: null, done: true }, a2: { rev: 1, teams: ["g2", "g3"], marks, elapsed: 60_000, at: 4_990_000, done: false } } } }]) });
    const mock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, data: live([4, 7]) }) }) as unknown as Response);
    vi.stubGlobal("fetch", mock);
    render(<OlympicsResultsScreen initial={live([3, 7])} />);
    const card = () => screen.getByRole("region", { name: "Badminton, Pool A" }).textContent;
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2_050); });
    expect(card()).toContain("6:48");
    expect(card()).toContain("Tim 23");
    await act(async () => { await vi.advanceTimersByTimeAsync(9_000); });
    expect(mock).toHaveBeenCalled();
    expect(card()).toContain("Tim 24");
    expect(within(screen.getByRole("table", { name: "Pool A" })).getAllByRole("row")[1].textContent).toBe("1Tim 111+6");
    expect(screen.getByText("15 : 9")).toBeTruthy();
  });

  it("opens a kelompok to the result of each of its matches, with or without a score", async () => {
    vi.useRealTimers();
    const teams = [1, 2, 3, 4, 5, 6].map(team);
    const pools: SportPlay["pools"] = [["g1", "g2", "g3"], ["g4", "g5", "g6"]];
    const over = { rev: 1, elapsed: 0, at: null, done: true };
    const { container } = render(<main><OlympicsResultsScreen initial={olympicsResults(teams, [
      { id: "badminton", name: "Badminton", winners: [null, null, null], play: { pools, bouts: { a1: { ...over, teams: ["g1", "g2"], marks: [15, 9] }, a3: { ...over, teams: ["g1", "g3"], marks: [null, null], order: ["g3", "g1"] } } } },
      { id: "renang", name: "Estafet renang", winners: [null, null, null], play: { pools: null, bouts: { r: { ...over, teams: teams.map(({ id }) => id), marks: [41_000, 39_500, null, null, null, null] } } } },
    ])} /></main>);
    const open = (name: string) => within(screen.getByRole("table", { name: "Tabel medali" })).getByRole("button", { name });
    fireEvent.click(open("Tim 1"));
    expect(open("Tim 1").getAttribute("aria-expanded")).toBe("true");
    const played = (sport: string) => within(within(screen.getByRole("table", { name: "Tabel medali" })).getByRole("group", { name: sport })).getAllByRole("listitem").map(item => item.textContent);
    expect(played("Badminton")).toEqual(["Lawan Tim 2Pool A15 : 9Menang", "Lawan Tim 3Pool AKalah"]);
    expect(played("Estafet renang")).toEqual(["Lomba0:41,00Ke-2"]);
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false }, "heading-order": { enabled: false } } });
    expect(violations.map(item => item.id)).toEqual([]);
    fireEvent.click(open("Tim 5"));
    expect(played("Estafet renang")).toEqual(["LombaTidak finis"]);
    expect(open("Tim 1").getAttribute("aria-expanded")).toBe("false");
  });

  it("is a detail screen of Agenda, open to a Navigator, in both languages", () => {
    expect(mainWamScreen(mainWamPath.olympicsResults)).toMatchObject({ tab: "agenda", level: "detail", title: "Gelanggang Nusantara", back: { title: "Agenda" } });
    expect(closedToNavigator(mainWamPath.olympicsResults)).toBe(false);
    render(<LangProvider lang="en"><OlympicsResultsScreen initial={start} /></LangProvider>);
    expect(rows("Badminton")[0]).toBe("Place 1Tim 2");
  });
});
