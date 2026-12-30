import axe from "axe-core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Bout, Slot, SportPlay } from "@/lib/main-wam/lomba";
import { DEFAULT_SETUP, NO_WINNERS, type OlympicsBoard } from "@/lib/main-wam/nilai";
import { mainWamApi } from "@/lib/routes";
import { SportScreen } from "./SportScreen";

/* The intern at the court: the draw, the score, the clock and the times. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2027-01-07T06:10:00+07:00")); window.history.replaceState(null, "", "/wam2026"); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const groups = Array.from({ length: 6 }, (_, at) => ({ id: `g${at + 1}`, number: at + 1, name: `Tim ${at + 1}` }));
const POOLS: SportPlay["pools"] = [["g1", "g2", "g3"], ["g4", "g5", "g6"]];
const board = (sportId: string, play: Partial<SportPlay> = {}): OlympicsBoard => ({
  groups, points: [300, 200, 100], manual: false, locked: false, now: Date.now(),
  sports: DEFAULT_SETUP.sports.map(sport => ({ ...sport, winners: NO_WINNERS, play: { pools: sport.id === sportId && sportId !== "renang" ? POOLS : null, bouts: {}, ...(sport.id === sportId ? play : {}) } })),
});
const over = (teams: string[], marks: number[]): Bout => ({ rev: 1, teams, marks, elapsed: 0, at: null, done: true });

type Sent = { slot: Slot; rev: number; teams: string[]; marks: (number | null)[]; order?: string[]; elapsed: number; running: boolean; done: boolean };
/** A server that keeps each match; `fail` answers the next saves. */
function server(initial: OlympicsBoard) {
  const sent: Sent[] = [], state = { fail: null as null | "offline" | number, board: initial };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const reply = (data: unknown, status = 200) => ({ ok: status === 200, status, json: async () => (status === 200 ? { ok: true, data } : { ok: false, message: "Pertandingan ini baru diubah di HP lain. Angkanya sudah disamakan." }) }) as unknown as Response;
    if (url !== mainWamApi.sportBout) return reply(state.board);
    if (state.fail === "offline") throw new Error("offline");
    if (state.fail) return reply(null, state.fail);
    const body = JSON.parse(String(init?.body)) as Sent;
    sent.push(body);
    return reply({ rev: body.rev + 1 });
  }));
  return { sent, state };
}
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = async (name: string | RegExp) => { fireEvent.click(button(name)); await pass(0); };
const score = (team: number) => screen.getByLabelText(`Skor Tim ${team}`).textContent;

describe("a match of badminton", () => {
  it("counts every tap at once, saves the whole match behind it, and ends with a winner", async () => {
    const { sent } = server(board("badminton"));
    render(<SportScreen initial={board("badminton")} sportId="badminton" />);
    await tap(/^Tim 1 lawan Tim 2/);
    await tap("Mulai pertandingan");
    expect(sent[0]).toMatchObject({ slot: "a1", rev: 0, teams: ["g1", "g2"], marks: [0, 0], running: true });
    for (let i = 0; i < 3; i += 1) fireEvent.click(button("Tambah 1 untuk Tim 2"));
    fireEvent.click(button("Tambah 1 untuk Tim 1"));
    fireEvent.click(button("Kurangi 1 dari Tim 2"));
    expect([score(1), score(2)]).toEqual(["1", "2"]);
    await pass(50);
    expect(sent.length).toBeLessThan(6);
    expect(sent.at(-1)).toMatchObject({ rev: sent.length - 1, marks: [1, 2] });
    await pass(60_000);
    expect(screen.getByRole("timer").textContent).toBe("7:00");
    await tap("Jeda");
    await pass(30_000);
    expect(screen.getByRole("timer").textContent).toBe("7:00");
    await tap("Selesai, Tim 2 menang");
    expect(sent.at(-1)).toMatchObject({ marks: [1, 2], running: false, done: true });
    expect(sent.at(-1)!.elapsed).toBeGreaterThanOrEqual(60_000);
    await tap("Kembali ke daftar");
    const table = screen.getByRole("table", { name: "Pool A" });
    expect(within(table).getAllByRole("row")[1].textContent).toBe("1Tim 211+1");
  });

  it("does not end on a draw, and says when the time is up", async () => {
    server(board("badminton"));
    render(<SportScreen initial={board("badminton")} sportId="badminton" />);
    await tap(/^Tim 1 lawan Tim 2/);
    await tap("Mulai pertandingan");
    expect((button("Selesai") as HTMLButtonElement).disabled).toBe(true);
    await pass(8 * 60_000 + 300);
    expect(screen.getByRole("timer").textContent).toBe("0:00");
    expect(screen.getByText("Waktu habis")).toBeTruthy();
    await tap("Tambah 1 untuk Tim 1");
    expect((button("Selesai, Tim 1 menang") as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the points through a lost connection and sends them later; another phone's change wins and says so", async () => {
    const { sent, state } = server(board("badminton"));
    render(<SportScreen initial={board("badminton")} sportId="badminton" />);
    await tap(/^Tim 1 lawan Tim 2/);
    await tap("Mulai pertandingan");
    state.fail = "offline";
    await tap("Tambah 1 untuk Tim 1");
    await tap("Tambah 1 untuk Tim 1");
    expect(screen.getByText("Belum tersimpan, dicoba lagi otomatis")).toBeTruthy();
    expect(score(1)).toBe("2");
    state.fail = null;
    await pass(3_100);
    expect(sent.at(-1)).toMatchObject({ rev: 1, marks: [2, 0] });
    expect(screen.getByText("Tersimpan")).toBeTruthy();
    state.fail = 409;
    state.board = board("badminton", { bouts: { a1: { rev: 9, teams: ["g1", "g2"], marks: [5, 4], elapsed: 1000, at: null, done: false } } });
    await tap("Tambah 1 untuk Tim 1");
    await pass(10);
    expect([score(1), score(2)]).toEqual(["5", "4"]);
    expect(screen.getByText(/baru diubah di HP lain/)).toBeTruthy();
  });

  it("knows who plays the semifinal, and asks for the teams when a pool is level", async () => {
    const poolB = { b1: over(["g4", "g5"], [15, 3]), b2: over(["g5", "g6"], [15, 3]), b3: over(["g4", "g6"], [15, 3]) };
    const clear = board("badminton", { bouts: { a1: over(["g1", "g2"], [15, 9]), a2: over(["g2", "g3"], [15, 9]), a3: over(["g1", "g3"], [15, 9]), ...poolB } });
    const { unmount } = render(<SportScreen initial={clear} sportId="badminton" />);
    expect(button(/^Tim 1 lawan Tim 5/).textContent).toContain("Semifinal 1");
    unmount();
    const { sent } = server(clear);
    render(<SportScreen initial={board("badminton", { bouts: { a1: over(["g1", "g2"], [15, 9]), a2: over(["g2", "g3"], [15, 9]), a3: over(["g1", "g3"], [9, 15]), ...poolB } })} sportId="badminton" />);
    await tap(/Semifinal 1/);
    expect(screen.getByText(/masih seri/)).toBeTruthy();
    fireEvent.click(button("Tim 3")); fireEvent.click(button("Tim 5"));
    await tap("Mulai pertandingan");
    expect(sent[0]).toMatchObject({ slot: "s1", teams: ["g3", "g5"] });
  });
});

describe("Isi langsung", () => {
  const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  const won = async (name: RegExp) => { fireEvent.click(within(screen.getByRole("group", { name: /Siapa yang menang|Urutan finis/ })).getByRole("button", { name })); await pass(0); };

  it("takes who won with one tap, and the score only when it is there", async () => {
    const { sent } = server(board("badminton"));
    render(<SportScreen initial={board("badminton")} sportId="badminton" direct />);
    await tap(/^Tim 1 lawan Tim 2/);
    expect((button("Simpan hasil") as HTMLButtonElement).disabled).toBe(true);
    await won(/^Tim 2/);
    await tap("Simpan, Tim 2 menang");
    expect(sent.at(-1)).toMatchObject({ slot: "a1", teams: ["g1", "g2"], marks: [null, null], order: ["g2", "g1"], running: false, done: true });
    expect(button(/^Tim 1 lawan Tim 2/).textContent).toContain("Tim 2 menang");

    await tap(/^Tim 2 lawan Tim 3/);
    type("Tim 2", "15");
    expect(screen.getByText("Isi skor keduanya, atau kosongkan keduanya.")).toBeTruthy();
    type("Tim 3", "15");
    expect(screen.getByText(/Skornya seri/)).toBeTruthy();
    type("Tim 3", "9");
    await tap("Simpan, Tim 2 menang");
    expect(sent.at(-1)).toMatchObject({ slot: "a2", marks: [15, 9], done: true });
    expect(sent.at(-1)).not.toHaveProperty("order");

    await tap(/^Tim 1 lawan Tim 2/);
    await tap("Hapus hasil");
    fireEvent.click(screen.getAllByRole("button", { name: "Hapus hasil" }).at(-1)!);
    await pass(0);
    expect(sent.at(-1)).toMatchObject({ slot: "a1", rev: 1, teams: [], done: false });
  });

  it("asks who plays when the earlier results do not say, and takes juara 1, 2 and 3 of the race", async () => {
    const { sent } = server(board("badminton"));
    const { unmount } = render(<SportScreen initial={board("badminton")} sportId="badminton" direct />);
    await tap(/Semifinal 1/);
    fireEvent.click(button("Tim 3")); fireEvent.click(button("Tim 5"));
    await won(/^Tim 5/);
    await tap("Simpan, Tim 5 menang");
    expect(sent.at(-1)).toMatchObject({ slot: "s1", teams: ["g3", "g5"], order: ["g5", "g3"] });
    unmount();
    const swim = server(board("renang"));
    render(<SportScreen initial={board("renang")} sportId="renang" direct />);
    expect(screen.queryByText(/heat|final|pool/i)).toBeNull();
    await tap(/^Semua kelompok/);
    for (const team of [/^Tim 3/, /^Tim 1/, /^Tim 5/]) await won(team);
    await tap("Simpan hasil");
    expect(swim.sent.at(-1)).toMatchObject({ slot: "r", teams: ["g1", "g2", "g3", "g4", "g5", "g6"], order: ["g3", "g1", "g5"], done: true });
    await tap(/^Semua kelompok/);
    type("Tim 4", "41,2"); type("Tim 6", "40,1");
    await tap("Simpan hasil");
    expect(swim.sent.at(-1)).toMatchObject({ slot: "r", marks: [null, null, null, 41_200, null, 40_100], done: true });
  });
});

it("renang: each kelompok gets its own time, the last one stops the clock, and a time can be typed over", async () => {
  const { sent } = server(board("renang"));
  render(<SportScreen initial={board("renang")} sportId="renang" />);
  await tap(/^Semua kelompok/);
  await tap("Mulai waktu");
  await pass(41_320);
  await tap("Tim 2 finis");
  await pass(1_000);
  await tap("Tim 1 finis");
  await pass(2_000);
  await tap("Tim 3 finis");
  expect(sent.at(-1)).toMatchObject({ slot: "r", marks: [42_320, 41_320, 44_320, null, null, null], running: true });
  for (const team of [4, 5, 6]) await tap(`Tim ${team} finis`);
  expect(sent.at(-1)).toMatchObject({ marks: [42_320, 41_320, 44_320, 44_320, 44_320, 44_320], running: false });
  fireEvent.change(screen.getByLabelText("Waktu Tim 3"), { target: { value: "44,1" } });
  fireEvent.blur(screen.getByLabelText("Waktu Tim 3"));
  await pass(0);
  expect(sent.at(-1)).toMatchObject({ marks: [42_320, 41_320, 44_100, 44_320, 44_320, 44_320] });
  await tap("Selesai");
  expect(sent.at(-1)!.done).toBe(true);
});

it("draws the pools first, three and three", async () => {
  const start = { ...board("basket"), sports: board("").sports };
  server(start);
  render(<SportScreen initial={start} sportId="basket" />);
  await tap("Atur pembagian");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Tempat Tim 1" })).getByRole("radio", { name: "Pool B" }));
  expect((button("Simpan pembagian") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Tempat Tim 6" })).getByRole("radio", { name: "Pool A" }));
  await tap("Simpan pembagian");
  const [url, init] = vi.mocked(fetch).mock.calls.find(([address]) => address === mainWamApi.sportPools)!;
  expect([url, JSON.parse(String(init?.body))]).toEqual([mainWamApi.sportPools, { sportId: "basket", pools: [["g2", "g3", "g6"], ["g4", "g5", "g1"]] }]);
});

it.each([false, true])("passes axe, with a match open (isi langsung: %s)", async direct => {
  vi.useRealTimers();
  server(board("basket"));
  const { container } = render(<main><SportScreen initial={board("basket", { bouts: { a1: { ...over(["g1", "g2"], [3, 4]), done: false } } })} sportId="basket" direct={direct} /></main>);
  fireEvent.click(button(/^Tim 1 lawan Tim 2/));
  const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false }, "heading-order": { enabled: false } } });
  expect(violations.map(item => item.id)).toEqual([]);
});
