// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgendaRow } from "@/lib/main-wam/peserta/agenda";
import type { GtsView } from "@/lib/main-wam/gts";
import { STAGE_VOTE, type VoteBoard, type VoteForMe } from "@/lib/main-wam/vote";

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
const { VoteControlScreen } = await import("./vote/VoteControlScreen");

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
  sessions: [{ id: "g1", title: "Guess the Spot", status: open ? "dibuka" : "belum", open, person: false, note: "Dimainkan di awal perjalanan.", untilArrival: open, levels: [{ level: 1, label: "Tingkat 1", grid: 2, targetSec: 60, pointsFast: 60, pointsSlow: 36, guessBonus: 50, imageUrl: "/x.jpg", ready: true, options: ["Taman Kenanga", "Danau Sunyi"], attempt: null }] }],
});

describe("Guess the Person", () => {
  const texts = ["Balas chat jam dua pagi.", "Mejanya penuh tanaman.", "Hafal warung kopi.", "Catatannya rapi.", "Suka baju hijau."];
  const on = { started: true, done: false, guessed: null, correct: false, points: 0, answer: null };
  const turn = (clues: number, message = "") => ({ data: { attempt: on, durationSec: null, question: { id: "p1", imageUrl: null, person: true, options: [], clues: texts.slice(0, clues).map((text, i) => ({ text, imageUrl: i === 1 ? "/detail.jpg" : null })) } }, message });
  const over = (points: number, score: number, clue: number) => ({ data: { attempt: { ...on, done: true, guessed: "Raka", correct: points > 0, points, answer: "Raka Wiratama", clue, score }, durationSec: 9, question: { id: "p1", imageUrl: "/wajah.jpg", person: true, options: [], clues: undefined } }, message: "" });
  const person = (levels = 1): GtsView => {
    const view = gts(true), [session] = view.sessions;
    view.sessions[0] = { ...session, title: "Guess the Person", person: true, levels: Array.from({ length: levels }, (_, i) => ({ ...session.levels[0], level: i + 1, person: true, imageUrl: null, options: [] })) };
    return view;
  };
  const field = () => screen.getByRole("textbox", { name: "Siapa dia?" }) as HTMLInputElement;
  const guess = async (name: string) => { fireEvent.change(field(), { target: { value: name } }); fireEvent.click(screen.getByRole("button", { name: "Tebak" })); await wait(10); };
  beforeEach(() => { window.scrollTo = () => undefined; });

  it("cannot be started while nobody has clues yet, also when it is open", () => {
    const view = person(0);
    view.sessions = [view.sessions[0]];
    show(<GtsScreen initial={view} />);
    expect(screen.getByText("Belum dibuka")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Menunggu panitia" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("goes from the rules to the first clue, opens clues, keeps a near name, and ends with the face and the points", async () => {
    show(<GtsScreen initial={person()} />);
    expect(screen.getByText(/Bisa dimainkan sampai kereta tiba\. 1 orang, 5 clue per orang\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    expect(screen.getByText("Nama lengkap nilainya penuh")).toBeTruthy();
    const sent: unknown[] = [];
    let next: unknown = turn(1);
    net.answer = async (_url, init) => { sent.push((init as { json?: unknown }).json); return next as never; };
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    await wait(10);
    expect(screen.getByText(texts[0])).toBeTruthy();
    expect(screen.getByText("Clue 1 dari 5")).toBeTruthy();
    expect(screen.queryByText("Nama lengkap nilainya penuh")).toBeNull();

    next = turn(2);
    fireEvent.click(screen.getByRole("button", { name: "Buka clue 2, nilainya jadi 80" }));
    await wait(10);
    expect(screen.getByAltText("Foto clue")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Clue sebelumnya" })).toBeTruthy();

    next = turn(2, "Hampir tepat. Cek lagi ejaannya.");
    await guess("Rakha");
    expect(screen.getByText("Hampir tepat. Cek lagi ejaannya.")).toBeTruthy();
    expect(field().value).toBe("Rakha");
    next = turn(3, "Bukan Rina. Clue 3 terbuka.");
    await guess("Rina");
    expect(screen.getByText("Bukan Rina. Clue 3 terbuka.")).toBeTruthy();
    expect(field().value).toBe("");

    next = over(42, 70, 3);
    await guess("Raka");
    expect(sent).toEqual([
      { action: "mulai", sessionId: "g1", level: 1 }, { action: "clue", clue: 1, sessionId: "g1", level: 1 }, { action: "tebak", guess: "Rakha", clue: 2, sessionId: "g1", level: 1 },
      { action: "tebak", guess: "Rina", clue: 2, sessionId: "g1", level: 1 }, { action: "tebak", guess: "Raka", clue: 3, sessionId: "g1", level: 1 },
    ]);
    expect(screen.getByRole("heading", { name: "Raka Wiratama" })).toBeTruthy();
    expect(screen.getByText("Tertebak di clue ke-3")).toBeTruthy();
    expect(screen.getByText("Nama panggilan dapat 70% dari 60 poin. Nama lengkap dapat semuanya.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat hasil" }));
    await wait(10);
    expect(screen.getByLabelText("42 dari 100 poin")).toBeTruthy();
  });

  it("keeps the name when it could not be sent, and a clue that did not open costs nothing", async () => {
    const view = person();
    view.sessions[0].levels[0] = { ...view.sessions[0].levels[0], attempt: on, clues: [{ text: texts[0], imageUrl: null }] };
    show(<GtsScreen initial={view} />);
    // A turn that is on goes on, without the rules again.
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan main" }));
    expect(screen.getByText(texts[0])).toBeTruthy();
    net.answer = async () => { throw new Error("putus"); };
    await guess("Raka");
    expect(field().value).toBe("Raka");
    fireEvent.click(screen.getByRole("button", { name: "Buka clue 2, nilainya jadi 80" }));
    await wait(10);
    expect(screen.getByText("Clue 1 dari 5")).toBeTruthy();
  });

  it("a colleague with two clues: says so, and the second is the last", async () => {
    const view = person(2);
    view.sessions[0].levels = view.sessions[0].levels.map((level, i) => ({ ...level, clueCount: i ? 3 : 2 }));
    show(<GtsScreen initial={view} />);
    expect(screen.getByText(/2 orang, 2 sampai 3 clue per orang\./)).toBeTruthy();
    const two = (open: number) => { const step = turn(open); return { ...step, data: { ...step.data, question: { ...step.data.question, clueCount: 2 } } }; };
    let next: unknown = two(1);
    net.answer = async () => next as never;
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    expect(screen.getByText("2 orang, 2 sampai 3 clue per orang")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    await wait(10);
    expect(screen.getByText("Clue 1 dari 2")).toBeTruthy();
    next = two(2);
    fireEvent.click(screen.getByRole("button", { name: "Buka clue 2, nilainya jadi 80" }));
    await wait(10);
    expect(screen.getByText("Clue 2 dari 2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Buka clue/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Menyerah, lihat jawabannya" })).toBeTruthy();
  });

  it("offers to give up only at the last clue, and goes on to the next person", async () => {
    const view = person(2);
    view.sessions[0].levels[0] = { ...view.sessions[0].levels[0], attempt: on, clues: texts.map(text => ({ text, imageUrl: null })) };
    show(<GtsScreen initial={view} />);
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan main" }));
    expect(screen.queryByRole("button", { name: /Buka clue/ })).toBeNull();
    net.answer = async () => over(0, 0, 5) as never;
    fireEvent.click(screen.getByRole("button", { name: "Menyerah, lihat jawabannya" }));
    await wait(10);
    expect(screen.getByText("Belum tertebak")).toBeTruthy();
    net.answer = async () => turn(1) as never;
    fireEvent.click(screen.getByRole("button", { name: "Orang berikutnya" }));
    await wait(10);
    expect(screen.getByText("Clue 1 dari 5")).toBeTruthy();
    expect(screen.getByLabelText("Orang 2 dari 2")).toBeTruthy();
  });
});

describe("screens that wait for the panitia", () => {
  it("Guess the Spot opens by itself once the panitia opened the session", async () => {
    show(<GtsScreen initial={gts(false)} />);
    expect((screen.getByRole("button", { name: "Menunggu panitia" }) as HTMLButtonElement).disabled).toBe(true);
    net.answer = async () => ({ data: gts(true), message: "" });
    await wait(15_100);
    expect((screen.getByRole("button", { name: "Mulai main" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("a photo that does not load does not start the clock: a message, and the player may try again", async () => {
    show(<GtsScreen initial={gts(true)} />);
    const sent: string[] = [];
    net.answer = async (_url, init) => { sent.push(init?.method ?? "GET"); return { data: gts(true), message: "" }; };
    photo = "gagal";
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    fireEvent.click(screen.getByRole("button", { name: "Mulai, waktu berjalan" }));
    await wait(0);
    expect(screen.getByText("Foto belum bisa dimuat. Periksa sinyal, lalu coba lagi.")).toBeTruthy();
    expect(sent).not.toContain("POST");
    expect(screen.getByRole("button", { name: "Mulai, waktu berjalan" })).toBeTruthy();
  });

  it("says how to play once, before the clock runs, and counts the peeks: one on an easy board, two on a hard one", async () => {
    window.localStorage.clear();
    const view = gts(true);
    view.sessions[0].levels.push({ ...view.sessions[0].levels[0], level: 3, label: "Tingkat 3", grid: 4 });
    show(<GtsScreen initial={view} />);
    const sent: unknown[] = [];
    net.answer = async (_url, init) => { sent.push(init?.method ?? "GET"); return { data: { attempt: { started: true, done: false, guessed: null, correct: false, points: 0, answer: null }, durationSec: null }, message: "" }; };
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    expect(screen.getByText("1 kali di foto mudah, 2 kali di foto sulit.")).toBeTruthy();
    expect(sent).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Mulai, waktu berjalan" }));
    await wait(0);
    expect(sent).toEqual(["POST"]);
    expect(screen.queryByText("Cara main")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Intip foto · sisa 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Tutup intipan" }));
    expect((screen.getByRole("button", { name: "Intipan habis" }) as HTMLButtonElement).disabled).toBe(true);
    // Coming back to the level does not give the peek again; a hard board has two.
    cleanup();
    view.sessions[0].levels[0].attempt = { started: true, done: false, guessed: null, correct: false, points: 0, answer: null };
    show(<GtsScreen initial={view} />);
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan main" }));
    await wait(0);
    expect(screen.getByRole("button", { name: "Intipan habis" })).toBeTruthy();
    cleanup();
    view.sessions[0].levels.shift();
    show(<GtsScreen initial={view} />);
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    fireEvent.click(screen.getByRole("button", { name: "Mulai, waktu berjalan" }));
    await wait(0);
    expect(screen.getByRole("button", { name: "Intip foto · sisa 2" })).toBeTruthy();
  });

  it("a guess sent again shows the answer saved the first time", async () => {
    show(<GtsScreen initial={gts(true)} />);
    net.answer = async () => ({ data: { attempt: { started: true, done: false, guessed: null, correct: false, points: 0, answer: null }, durationSec: null }, message: "" });
    fireEvent.click(screen.getByRole("button", { name: "Mulai main" }));
    fireEvent.click(screen.getByRole("button", { name: "Mulai, waktu berjalan" }));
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
    const vote = (status: "menunggu" | "dibuka"): VoteForMe => ({ migrated: true, demo: false, vote: { id: "v1", title: "Kostum terbaik", description: "", status, durationMin: 10, closesAt: null, options: [{ id: "a", label: "RIMBA", group: null }, { id: "b", label: "AWAN", group: null }], ownLeftOut: true, mine: null, criteria: [], marks: {}, turns: false, active: null, bodWeight: null, coeJuror: false, refusal: null } });
    show(<VoteScreen initial={vote("menunggu")} />);
    expect(screen.queryByRole("group", { name: "Nilai untuk RIMBA" })).toBeNull();
    net.answer = async () => ({ data: vote("dibuka"), message: "" });
    await wait(15_100);
    fireEvent.click(screen.getAllByRole("button", { name: "4" })[0]);
    await wait(15_100);
    expect(screen.getAllByRole("button", { name: "4" })[0].getAttribute("aria-pressed")).toBe("true");
  });

  it("Vote in turns starts an empty form for the next option, and leaves the own kelompok out", async () => {
    const criteria = [{ id: "k1", label: "Suara", weight: 60 }, { id: "k2", label: "Gerak", weight: 40 }];
    const turn = (id: string, label: string, over: Partial<NonNullable<VoteForMe["vote"]>> = {}): VoteForMe => ({ migrated: true, demo: false, vote: {
      id: "v1", title: "Yel-yel", description: "", status: "dibuka", durationMin: 10, closesAt: null, options: [{ id, label, group: null }], ownLeftOut: true, mine: null, criteria, marks: {}, turns: true,
      active: { id, label, group: null, own: false }, bodWeight: 60, coeJuror: false, refusal: null, ...over,
    } });
    show(<VoteScreen initial={turn("a", "RIMBA")} />);
    const mark = (criterion: string, option: string, n: number) => fireEvent.click(within(screen.getByRole("group", { name: `${criterion}, nilai untuk ${option}` })).getByRole("button", { name: String(n) }));
    const button = () => screen.getByRole("button", { name: "Kirim penilaian" }) as HTMLButtonElement;
    mark("Suara", "RIMBA", 4);
    expect(button().disabled).toBe(true);
    mark("Gerak", "RIMBA", 2);
    expect(button().disabled).toBe(false);
    net.answer = async () => ({ data: turn("a", "RIMBA", { mine: { a: 3 }, marks: { a: { k1: 4, k2: 2 } } }), message: "" });
    fireEvent.click(button());
    await wait(0);
    expect(screen.getByText("Nilaimu untuk RIMBA sudah tersimpan.")).toBeTruthy();
    // The next one: nothing of the first is carried over, though the first stays saved.
    net.answer = async () => ({ data: turn("b", "AWAN", { mine: { a: 3 }, marks: { a: { k1: 4, k2: 2 } } }), message: "" });
    await wait(5_100);
    expect(button().disabled).toBe(true);
    net.answer = async () => ({ data: turn("c", "BINTANG", { options: [], active: { id: "c", label: "BINTANG", group: null, own: true } }), message: "" });
    await wait(5_100);
    expect(screen.getByText("Kelompokmu sedang dinilai")).toBeTruthy();
    net.answer = async () => ({ data: turn("", "", { options: [], active: null }), message: "" });
    await wait(5_100);
    expect(screen.getByText("Menunggu giliran berikutnya")).toBeTruthy();
  });

  it("the panitia moves a vote in turns on with one button", async () => {
    const option = (id: string, label: string, voters: number) => ({ id, label, group: null, voters, bod: 0, ownVoters: 0, ownBod: 0 });
    const board = (activeId: string | null, a = 0): VoteBoard => ({ migrated: true, demo: false, totalVoters: 56, totalBod: 2, totalCoe: 6, teams: ["RIMBA", "AWAN"], flexible: true, sessions: [{
      id: "v1", title: "Yel-yel", description: "", status: "dibuka", durationMin: 10, closesAt: null, voters: a, bod: 0, winners: [], shown: false, settings: STAGE_VOTE, activeId, options: [option("a", "RIMBA", a), option("b", "AWAN", 0)],
    }] });
    show(<VoteControlScreen initial={board(null)} />);
    net.answer = async () => ({ data: board("a", 9), message: "" });
    fireEvent.click(screen.getByRole("button", { name: "Buka penilaian RIMBA" }));
    await wait(0);
    expect(screen.getByText("Sedang dinilai")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Lanjut ke AWAN" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Jeda" })).toBeTruthy();
  });
});
