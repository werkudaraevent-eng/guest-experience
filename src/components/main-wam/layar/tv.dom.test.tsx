import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { LAYAR_GAMES, type KaraokeLayar, type LayarView, type VoteLayar } from "@/lib/main-wam/layar";
import { sampleLayar } from "@/lib/main-wam/layar-sample";
import { LayarTv } from "./LayarTv";
import { LiveScreen } from "./LiveScreen";
import { TV_POLL_MS } from "./useLayar";

/* Layar TV and Lihat live: what a room may see (counts and progress), never a point, a rank or a score; Vote's winners only once shown. */

beforeAll(() => {
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const NOW = new Date("2027-01-06T13:12:00Z");
const vote = (over: Partial<VoteLayar> = {}): VoteLayar => ({ ...sampleLayar("vote", NOW) as VoteLayar, ...over });
const tv = (view: LayarView) => render(<LayarTv initial={view} feedUrl={null} />);

describe("Layar TV", () => {
  it.each(LAYAR_GAMES)("%s: draws on the TV and the phone without points or ranks", game => {
    const text = [tv(sampleLayar(game, NOW)), render(<LiveScreen initial={sampleLayar(game, NOW)} feedUrl={null} />)].map(({ container }) => container.textContent ?? "").join(" ");
    expect(text.length).toBeGreaterThan(80);
    expect(text).not.toMatch(/\bpoin\b|juara \d/i);
  });

  it("Guess the Person: what each clue is worth in place of the puzzle, also once it is over", () => {
    const view = { ...sampleLayar("guess-the-spot", NOW), person: true, title: "Guess the Person" } as LayarView;
    const { unmount } = tv(view);
    expect(screen.queryByRole("img", { name: /Papan foto/ })).toBeNull();
    expect(screen.getByRole("list", { name: "Nilai tiap clue" }).textContent).toBe("Clue 1100poinClue 280poinClue 360poinClue 440poinClue 520poin");
    unmount();
    const { container } = tv({ ...view, phase: "selesai" } as LayarView);
    expect(screen.getByText("Semua tebakan sudah masuk")).toBeTruthy();
    expect(container.textContent).not.toMatch(/keping|susun/i);
  });

  it("Vote, buka: hitung mundur, suara masuk dan partisipasi per tim", () => {
    tv(vote());
    expect(screen.getByText("Langsung")).toBeTruthy();
    expect(screen.getByText("04:12")).toBeTruthy();
    expect(screen.getByText("dari 60 pemilih")).toBeTruthy();
    expect(screen.getByText("2 dari 3 sudah menilai")).toBeTruthy();
  });

  it("Karaoke, penilaian: lingkaran kosong sampai orangnya menilai, lalu fotonya atau inisialnya; BOD tidak dipisah", () => {
    const voters = [{ id: "a", initials: "AN", photo: "/foto/a" }, { id: "b", initials: "BT", photo: null }];
    const view: KaraokeLayar = { ...sampleLayar("karaoke", NOW) as KaraokeLayar, voters, total: 58 };
    for (const { container, unmount } of [() => tv(view), () => render(<LiveScreen initial={view} feedUrl={null} />)].map(show => show())) {
      const faces = [...within(container).getByRole("img", { name: "2 dari 58 sudah menilai" }).children];
      expect(faces).toHaveLength(58);
      expect(faces.map(face => face.textContent).filter(Boolean)).toEqual(["AN", "BT"]);
      expect(faces.map(face => face.querySelector("img")?.getAttribute("src")).filter(Boolean)).toEqual(["/foto/a"]);
      expect(container.textContent).not.toMatch(/vokal|lagu|tema|BOD|penonton/i);
      unmount();
    }
    const { container } = tv(view);
    expect(container.textContent).not.toMatch(/pukul|\d\d\.\d\d/i);
  });

  it("Karaoke, urutan: berputar sekali sesudah diacak, dan HP tidak mendahului layar", () => {
    const order = { ...sampleLayar("karaoke", NOW) as KaraokeLayar, mode: "jadwal" as const, voting: false };
    const reels = (view: LayarView) => { const { container, unmount } = tv(view); const count = container.querySelectorAll("[class*=reelStrip]").length; unmount(); return count; };
    expect(reels(order)).toBe(0);
    expect(reels({ ...order, shuffledAt: new Date(NOW.getTime() - 3_000).toISOString() })).toBe(order.turns.length);
    expect(reels({ ...order, shuffledAt: new Date(NOW.getTime() - 60_000).toISOString() })).toBe(0);
    const phone = render(<LiveScreen initial={{ ...order, shuffledAt: new Date(NOW.getTime() - 3_000).toISOString() }} feedUrl={null} />);
    expect(phone.container.textContent).toContain("Urutan sedang diacak");
    expect(phone.container.textContent).not.toContain("Urutan tampil");
  });

  it("Karaoke, putaran kedua: hanya urutan putaran itu, dan tidak mengajak menilai", () => {
    const base = sampleLayar("karaoke", NOW) as KaraokeLayar;
    const again = base.turns.slice(0, 2).map((turn, i) => ({ ...turn, id: `ulang-${i}`, order: 7 + i, round: 2, status: "menunggu" as const }));
    const view: KaraokeLayar = { ...base, mode: "jadwal", voting: false, voters: [], turns: [...base.turns.map(turn => ({ ...turn, status: "selesai" as const })), ...again], activeId: "ulang-0" };
    const { container, rerender } = render(<LayarTv initial={view} feedUrl={null} />);
    expect(container.querySelectorAll("[class*=listRow], li").length).toBeLessThanOrEqual(2);
    expect(container.textContent).toContain("tanpa penilaian");
    expect(container.textContent).not.toContain("Cara menilai");
    rerender(<LayarTv key="nyala" initial={{ ...view, secondScored: true }} feedUrl={null} />);
    expect(container.textContent).toContain("Cara menilai");
  });

  it("shows each kelompok's own photo once it has one, else its standard picture, never its number", () => {
    const { container } = tv(vote({ teamPhotos: { 2: "/api/layar/k/tim/2?v=9" } }));
    const cards = [...container.querySelectorAll("li")].filter(item => item.querySelector("img"));
    expect([...cards[0].querySelectorAll("img")].map(img => img.getAttribute("src"))).toEqual(["/wam/tim/opus.webp"]);
    expect([...cards[1].querySelectorAll("img")].map(img => img.getAttribute("src"))).toEqual(["/wam/tim/haiku.webp", "/api/layar/k/tim/2?v=9"]);
    expect(cards[0].textContent).not.toMatch(/\d/);
  });

  it("Vote, tutup: suara akhir, juara belum disebut", () => {
    const { container } = tv(vote({ stage: "tutup" }));
    expect(screen.getByText("Suara akhir")).toBeTruthy();
    expect(screen.queryByText("Langsung")).toBeNull();
    expect(container.querySelectorAll("article")).toHaveLength(0);
  });

  it("Vote, hasil: Juara 1, 2 dan 3 sesuai urutan, tanpa angka nilai", () => {
    const view = vote({ stage: "hasil" });
    const { container } = tv({ ...view, winners: [2, 0, 3].map(i => view.options[i].id) });
    const places = [...container.querySelectorAll("article")].map(card => card.textContent ?? "");
    [2, 0, 3].forEach((option, i) => { expect(places[i]).toContain(`Juara ${i + 1}`); expect(places[i]).toContain(view.options[option].name); });
    expect(container.textContent).not.toMatch(/\d[.,]\d/);
  });

  it("keeps itself fresh, and after three failed reads says so while the last numbers stay", async () => {
    vi.useFakeTimers({ now: NOW });
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ ok: true, data: vote({ voters: 48 }) })));
    render(<LayarTv initial={vote()} feedUrl="/feed" />);
    await act(() => vi.advanceTimersByTimeAsync(TV_POLL_MS + 50));
    expect(screen.getByText("48")).toBeTruthy();
    fetch.mockRejectedValue(new Error("offline"));
    await act(() => vi.advanceTimersByTimeAsync(TV_POLL_MS * 3 + 200));
    expect(screen.getByText("Menyambung lagi")).toBeTruthy();
    expect(screen.getByText("48")).toBeTruthy();
  });
});
