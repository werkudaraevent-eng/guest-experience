// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { ToastProvider } from "@/components/main-wam/ui";
import { gameLock, LOCK_GAMES, LOCK_TITLES, sampleLocks } from "@/lib/main-wam/kunci";
import { mainWamApi } from "@/lib/routes";

/* Kunci game: the panitia's list, and what a participant sees while a game is locked. */

const request = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/components/main-wam/peserta/request", async original => ({ ...(await original<object>()), mwRequest: request }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: () => undefined }), usePathname: () => "/wam2026/kelola/kunci" }));
const { LockPanel } = await import("./LockPanel");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { request.mockReset(); refresh.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const draw = (testing = false) => render(<ToastProvider><LockPanel initial={sampleLocks()} testing={testing} /></ToastProvider>);

describe("the panitia's list", () => {
  it("shows every game with its state, and asks before a change reaches the phones", async () => {
    draw();
    const vote = screen.getByRole("region", { name: "Vote" });
    expect(screen.getAllByRole("radiogroup", { name: /^Kunci / })).toHaveLength(LOCK_GAMES.length);
    expect(within(vote).getByText("Terkunci")).toBeTruthy();
    request.mockResolvedValue({ data: { locks: sampleLocks().map(lock => (lock.game === "vote" ? { ...lock, choice: "buka", open: true, reason: null, guide: false } : lock)) }, message: "Vote dibuka." });
    fireEvent.click(within(vote).getByText("Buka"));
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Buka Vote?" })).getByRole("button", { name: "Buka" }));
    await waitFor(() => expect(within(vote).getByText("Terbuka")).toBeTruthy());
    expect(request).toHaveBeenCalledWith(mainWamApi.locksControl, { method: "PUT", json: { game: "vote", choice: "buka" } });
  });

  it("starts a practice after a question, says participants still find it locked, and ends it again", async () => {
    draw();
    const vote = screen.getByRole("region", { name: "Vote" });
    expect(within(screen.getByRole("region", { name: LOCK_TITLES.misi })).queryByRole("button", { name: "Mulai latihan" })).toBeNull();
    const practice = { at: "2027-01-01T00:00:00Z", until: "2099-01-01T00:00:00Z" };
    request.mockResolvedValueOnce({ data: { locks: sampleLocks().map(lock => (lock.game === "vote" ? { ...lock, practice } : lock)) }, message: "Latihan Vote dimulai." });
    fireEvent.click(within(vote).getByRole("button", { name: "Mulai latihan" }));
    const ask = await screen.findByRole("alertdialog", { name: "Mulai latihan Vote?" });
    expect(within(ask).getByText(/Peserta lain tetap melihat game terkunci/)).toBeTruthy();
    fireEvent.click(within(ask).getByRole("button", { name: "Mulai latihan" }));
    const end = await within(vote).findByRole("button", { name: "Selesaikan latihan" });
    expect(request).toHaveBeenCalledWith(mainWamApi.locksControl, { method: "PUT", json: { game: "vote", latihan: true } });
    request.mockResolvedValueOnce({ data: { locks: sampleLocks() }, message: "Latihan Vote selesai." });
    fireEvent.click(end);
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Selesaikan latihan Vote?" })).getByRole("button", { name: "Selesai" }));
    expect(await within(vote).findByRole("button", { name: "Mulai latihan" })).toBeTruthy();
    expect(request).toHaveBeenLastCalledWith(mainWamApi.locksControl, { method: "PUT", json: { game: "vote", latihan: false } });
  });

  it("offers no practice in mode uji", () => {
    draw(true);
    expect(screen.queryByRole("button", { name: "Mulai latihan" })).toBeNull();
  });

  it("says in mode uji how to see a locked screen", () => {
    draw(true);
    expect(screen.getByText(/^Mode uji: penguji bisa membuka/)).toBeTruthy();
  });
});

describe("a locked game on a participant's phone", () => {
  const locked = (game: (typeof LOCK_GAMES)[number], startsAt: string | null) =>
    gameLock(game, { hours: startsAt ? { startsAt, endsAt: "2099-01-01T00:00:00Z" } : null, now: Date.now(), trial: false, press: game === "misi" ? { state: "kunci", at: "2027-01-05T00:00:00Z" } : null });

  it.each(LOCK_GAMES)("%s: only how it is played, with example pictures and nothing to press", game => {
    render(<GameGuideScreen lock={locked(game, null)} />);
    expect(screen.getByText("Terkunci")).toBeTruthy();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole("img").length).toBeGreaterThanOrEqual(1);
    for (const role of ["button", "link", "textbox", "slider"]) expect(screen.queryByRole(role)).toBeNull();
  });

  it("swaps to the game when its time comes, without a tap", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => Response.json({ ok: true, data: { locked: ["vote"] } }));
    vi.stubGlobal("fetch", fetch);
    render(<GameGuideScreen lock={locked("karaoke", new Date(Date.now() + 5_000).toISOString())} />);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(refresh).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(6_000);
    expect(refresh).toHaveBeenCalled();
  });
});
