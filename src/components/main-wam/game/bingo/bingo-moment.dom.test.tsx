import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BingoBoard } from "@/lib/main-wam/bingo";
import { BingoScreen } from "./BingoScreen";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/main-wam/peserta/request", async original => ({ ...(await original<object>()), mwRequest: request }));
vi.mock("next/navigation", () => ({ usePathname: () => "/wam2026/game/night-bingo", useRouter: () => ({ push() {}, back() {}, refresh() {} }) }));

// A kelompok of its own per test: what a phone celebrated is also kept in memory.
let kelompok = 0;
const board = (sah: number[]): BingoBoard => ({
  mode: "nyata", group: { id: `g-${kelompok}`, number: 1, name: "OPUS" }, maxRetries: 5, canSubmit: true, hours: { startsAt: "2027-01-06T17:00:00+07:00", endsAt: "2027-01-06T20:00:00+07:00" },
  cells: Array.from({ length: 16 }, (_, i) => ({ id: `c-${i}`, row: Math.floor(i / 4), col: i % 4, category: "Chill", title: `Misi ${i + 1}`, points: 100, status: sah.includes(i) ? "sah" : "kosong" })),
});
const moment = () => screen.queryByRole("dialog", { name: /Bingo|Misi selesai/ });

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { kelompok += 1; vi.useFakeTimers(); window.localStorage.clear(); request.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Night Bingo on the participant's phone", () => {
  it("names no DOSE feeling on the board or in a square's sheet (owner, 30 Dec 2026)", () => {
    render(<BingoScreen initial={board([])} />);
    fireEvent.click(within(screen.getByRole("group", { name: /Papan BNS/ })).getAllByRole("button")[0]);
    expect(document.body.textContent).not.toMatch(/dose|dopamine|oxytocin|serotonin|endorphin/i);
  });

  it("has no directions button", () => {
    render(<BingoScreen initial={board([])} />);
    expect(screen.queryByText(/Arah ke BNS/)).toBeNull();
    expect(moment()).toBeNull();
  });

  it("opens the Bingo moment when the panitia's approval arrives, and only once", async () => {
    request.mockResolvedValue({ data: board([0, 1, 2, 3]) });
    const { unmount } = render(<BingoScreen initial={board([0, 1, 2])} />);
    expect(moment()).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(moment()?.textContent).toContain("Baris 1 jadi garis lurus pertama kelompokmu.");
    expect(moment()?.textContent).toContain("500");
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke papan" }));
    expect(moment()).toBeNull();
    unmount();
    render(<BingoScreen initial={board([0, 1, 2, 3])} />);
    expect(moment()).toBeNull();
  });

  it("celebrates the same line again after the board was emptied (Reset hasil uji)", () => {
    const first = render(<BingoScreen initial={board([0, 1, 2, 3])} />);
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke papan" }));
    first.unmount();
    render(<BingoScreen initial={board([])} />).unmount();
    render(<BingoScreen initial={board([0, 1, 2, 3])} />);
    expect(moment()).not.toBeNull();
  });

  it("waits until the square's sheet is closed", async () => {
    request.mockResolvedValue({ data: board([0, 1, 2, 3]) });
    render(<BingoScreen initial={board([0, 1, 2])} />);
    fireEvent.click(screen.getByRole("button", { name: /Misi 9/ }));
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(moment()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Tutup/ }));
    expect(moment()).not.toBeNull();
  });

  it("says Misi selesai when all 16 are sah", () => {
    render(<BingoScreen initial={board(Array.from({ length: 16 }, (_, i) => i))} />);
    expect(screen.getByRole("dialog", { name: "Misi selesai" }).textContent).toContain("Semua 16 kotak sah. Panitia sudah diberi tahu.");
  });

  it("takes no photo before the session or after its end, says so, and stays open in mode uji", async () => {
    vi.setSystemTime(new Date("2027-01-06T20:00:00+07:00"));
    const { unmount } = render(<BingoScreen initial={board([])} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    expect(screen.getByText(/Game sudah ditutup\. Foto yang sudah dikirim/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Misi 9/ }));
    expect(screen.getByText("Game sudah ditutup pukul 20.00.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ambil foto bukti" })).toBeNull();
    unmount();
    vi.setSystemTime(new Date("2027-01-06T09:00:00+07:00"));
    const before = render(<BingoScreen initial={board([])} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    fireEvent.click(screen.getByRole("button", { name: /Misi 9/ }));
    expect(screen.getAllByText(/Foto bisa dikirim mulai/)).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Ambil foto bukti" })).toBeNull();
    before.unmount();
    render(<BingoScreen initial={{ ...board([]), trial: true }} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    fireEvent.click(screen.getByRole("button", { name: /Misi 9/ }));
    expect(screen.getByRole("button", { name: "Ambil foto bukti" })).toBeTruthy();
  });
});
