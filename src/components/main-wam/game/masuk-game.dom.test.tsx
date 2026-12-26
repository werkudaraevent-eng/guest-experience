// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgendaRow } from "@/lib/main-wam/peserta/agenda";
import type { GtsView } from "@/lib/main-wam/gts";
import type { VoteForMe } from "@/lib/main-wam/vote";

/*
 * The way into a game and the screens that wait for the panitia: "Buka game" on a running session, Guess the Spot
 * and Vote that open by themselves, and a guess sent again after a lost answer. Made-up names only.
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/wam2026/game/vote", useRouter: () => ({ push() {}, back() {}, refresh() {}, replace() {} }) }));
const net = vi.hoisted(() => ({ answer: (async () => ({ data: null, message: "" })) as (url: string, init?: { method?: string }) => Promise<{ data: unknown; message: string }> }));
vi.mock("../peserta/request", async original => ({ ...(await original<typeof import("../peserta/request")>()), mwRequest: (url: string, init?: { method?: string }) => net.answer(url, init) }));

const { ToastProvider } = await import("@/components/main-wam/ui");
const { AgendaTimeline } = await import("../peserta/agenda/AgendaTimeline");
const { GtsScreen } = await import("./gts/GtsScreen");
const { VoteScreen } = await import("./vote/VoteScreen");

/** jsdom loads no pictures: each one answers at once, as `photo` says. */
let photo: "ada" | "gagal" = "ada";
beforeEach(() => {
  vi.useFakeTimers();
  photo = "ada";
  vi.stubGlobal("Image", class { onload?: () => void; onerror?: () => void; set src(_url: string) { queueMicrotask(() => (photo === "ada" ? this.onload?.() : this.onerror?.())); } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const show = (node: ReactNode) => render(<ToastProvider>{node}</ToastProvider>);
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

const row = (over: Partial<AgendaRow>): AgendaRow => ({ id: "s1", start: "10.35", end: "17.02", title: "Kereta ke Malang", place: "", status: "live", changed: false, kind: "perjalanan", next: false,
  game: { key: "guess-the-spot", label: "Guess the Spot", href: "/wam2026/game/guess-the-spot" }, ...over });

describe("Buka game in Agenda", () => {
  it("is on the running train, which keeps its Perjalanan tag; not before it leaves", () => {
    const { rerender } = render(<AgendaTimeline rows={[row({})]} label="Agenda" />);
    expect(screen.getByRole("link", { name: "Buka game" }).getAttribute("href")).toBe("/wam2026/game/guess-the-spot");
    expect(screen.getByText("Perjalanan")).toBeTruthy();
    rerender(<AgendaTimeline rows={[row({ status: "upcoming" })]} label="Agenda" />);
    expect(screen.queryByRole("link", { name: "Buka game" })).toBeNull();
  });
});

const gts = (open: boolean): GtsView => ({
  sample: false, migrated: true, group: { number: 1, name: "BINTANG" }, canPlay: true, points: 0,
  sessions: [{ id: "g1", title: "Sesi 1", status: open ? "dibuka" : "belum", open, window: "", levels: [{ level: 1, label: "Tingkat 1", grid: 2, targetSec: 60, pointsFast: 60, pointsSlow: 36, guessBonus: 50, imageUrl: "/x.jpg", ready: true, options: ["Taman Kenanga", "Danau Sunyi"], attempt: null }] }],
});

describe("screens that wait for the panitia", () => {
  it("Guess the Spot opens by itself once the panitia opened the session", async () => {
    show(<GtsScreen initial={gts(false)} />);
    expect((screen.getByRole("button", { name: "Menunggu panitia" }) as HTMLButtonElement).disabled).toBe(true);
    net.answer = async () => ({ data: gts(true), message: "" });
    await wait(15_100);
    expect((screen.getByRole("button", { name: "Mulai sesi" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("a photo that does not load does not start the clock: a message, and the player may try again", async () => {
    show(<GtsScreen initial={gts(true)} />);
    const sent: string[] = [];
    net.answer = async (_url, init) => { sent.push(init?.method ?? "GET"); return { data: gts(true), message: "" }; };
    photo = "gagal";
    fireEvent.click(screen.getByRole("button", { name: "Mulai sesi" }));
    await wait(0);
    expect(screen.getByText("Foto belum bisa dimuat. Periksa sinyal, lalu coba lagi.")).toBeTruthy();
    expect(sent).not.toContain("POST");
    expect(screen.getByRole("button", { name: "Mulai sesi" })).toBeTruthy();
  });

  it("a guess sent again shows the answer saved the first time", async () => {
    show(<GtsScreen initial={gts(true)} />);
    net.answer = async () => ({ data: { attempt: { started: true, done: false, guessed: null, correct: false, points: 0, answer: null }, durationSec: null }, message: "" });
    fireEvent.click(screen.getByRole("button", { name: "Mulai sesi" }));
    await wait(0);
    // 2 by 2, shifted by three: put every piece in its place.
    const tiles = () => screen.getAllByRole("button").filter(button => /keping/i.test(button.getAttribute("aria-label") ?? ""));
    for (const [from, to] of [[0, 1], [1, 2], [2, 3]]) { fireEvent.click(tiles()[from]); fireEvent.click(tiles()[to]); }
    net.answer = async () => ({ data: { attempt: { started: true, done: true, guessed: "Danau Sunyi", correct: false, points: 60, answer: "Taman Kenanga" }, durationSec: null }, message: "Tingkat ini sudah dijawab. Hasil pertamamu yang dihitung." });
    fireEvent.click(screen.getByRole("button", { name: /Taman Kenanga/ }));
    await wait(0);
    expect(screen.getByText("60 poin")).toBeTruthy();
    expect(screen.getByText("Tingkat ini sudah dijawab. Hasil pertamamu yang dihitung.")).toBeTruthy();
  });

  it("Vote opens by itself, and keeps scores not sent yet when it asks again", async () => {
    const vote = (status: "menunggu" | "dibuka"): VoteForMe => ({ migrated: true, demo: false, vote: { id: "v1", title: "Kostum terbaik", description: "", status, durationMin: 10, closesAt: null, options: [{ id: "a", label: "RIMBA" }, { id: "b", label: "AWAN" }], ownLeftOut: true, mine: null } });
    show(<VoteScreen initial={vote("menunggu")} />);
    expect(screen.queryByRole("group", { name: "Nilai untuk RIMBA" })).toBeNull();
    net.answer = async () => ({ data: vote("dibuka"), message: "" });
    await wait(15_100);
    fireEvent.click(screen.getAllByRole("button", { name: "4" })[0]);
    await wait(15_100);
    expect(screen.getAllByRole("button", { name: "4" })[0].getAttribute("aria-pressed")).toBe("true");
  });
});
