import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { LAYAR_GAMES, type KaraokeLayar, type LayarView, type VoteLayar } from "@/lib/main-wam/layar";
import { WHEEL_MS, wheelMs } from "@/lib/main-wam/karaoke";
import { sampleLayar } from "@/lib/main-wam/layar-sample";
import { SAMPLE_KARAOKE_TURNS } from "@/lib/main-wam/sample-v2";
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
      expect(container.textContent).not.toMatch(/lagu|tema|BOD|penonton/i);
      unmount();
    }
    const { container } = tv(view);
    expect(container.textContent).not.toMatch(/pukul|\d\d\.\d\d/i);
    expect(within(container).getByRole("list", { name: "Yang dinilai" }).textContent).toBe("40%Teknik Vokal25%Penampilan Panggung20%Kreativitas & Konsep15%Kekompakan Tim");
  });

  const names = SAMPLE_KARAOKE_TURNS.map(turn => turn.group);
  /** Before the first performance; `ago`: ms since the wheel started (null: it has not). Without `team` the server leaves out who it is. */
  const before = (ago: number | null, order: KaraokeLayar["order"], known = true): KaraokeLayar => {
    const base = sampleLayar("karaoke", NOW) as KaraokeLayar;
    return { ...base, mode: "jadwal", voting: false, voters: [], activeId: null, order, turns: base.turns.map(turn => ({ ...turn, status: "menunggu" as const, team: known ? turn.team : null })), shuffledAt: ago === null ? null : new Date(NOW.getTime() - ago).toISOString() };
  };
  const named = (text: string) => names.filter(name => text.includes(name));

  it("Karaoke, roda: satu rangkaian di awal mengisi urutan 1 sampai 6, lalu urutan lengkap", async () => {
    vi.useFakeTimers();
    const { container } = tv({ ...before(0, "roda"), now: NOW.toISOString() });
    const board = () => named(container.querySelector("ol")!.textContent!);
    const wheel = () => container.querySelector("[data-roda]")?.getAttribute("data-roda");
    expect([wheel(), board().length]).toEqual(["siap", 0]);
    await act(async () => { await vi.advanceTimersByTimeAsync(WHEEL_MS.lead + 20); });
    expect([wheel(), board().length]).toEqual(["putar", 0]);
    await act(async () => { await vi.advanceTimersByTimeAsync(WHEEL_MS.spin); });
    expect([wheel(), board()]).toEqual(["henti", names.slice(0, 1)]);
    for (let left = wheelMs(6); left > 0; left -= 500) await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(wheel()).toBeUndefined();
    expect(named(container.textContent!)).toEqual(names);
    expect(container.textContent).not.toMatch(/roda/i);
  });

  it("Karaoke, sebelum roda: TV hanya menampilkan nomor, dan HP menunggu roda selesai", () => {
    const list = tv(before(null, "tertutup", false)).container;
    expect(list.querySelectorAll("ul li")).toHaveLength(6);
    expect(named(list.querySelector("ul")!.textContent!)).toEqual([]);
    for (const order of ["tertutup", "roda"] as const) {
      const phone = render(<LiveScreen initial={before(order === "roda" ? 0 : null, order, false)} feedUrl={null} />).container.textContent!;
      expect(phone).toMatch(/roda.*di layar panggung/i);
      expect(phone).not.toContain("Urutan tampil");
    }
  });

  it("Karaoke, podium: dari peringkat 6 ke juara 1, yang belum dibuka kosong, dengan persen hasilnya", () => {
    const base = sampleLayar("karaoke", NOW) as KaraokeLayar;
    const all = base.teams.map((team, i) => ({ position: i + 1, rank: i + 1, ...team, percent: 90 - i * 2.5 }));
    const show = (opened: number) => { cleanup(); return tv({ ...base, voting: false, mode: "selesai", podium: { count: 6, opened, rows: all.slice(Math.max(0, 6 - opened)) } }).container; };
    expect(show(0).querySelectorAll("img[src*='/wam/tim/']")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Siapa juaranya?" })).toBeTruthy();
    show(1);
    expect(screen.getByRole("heading", { name: all[5].name })).toBeTruthy();
    expect(screen.getByText("Peringkat 6")).toBeTruthy();
    expect(show(1).textContent!.match(/\d+,\d%/g)).toEqual(["77,5%", "77,5%"]);
    const whole = show(7);
    expect([...screen.getByRole("list", { name: "Podium" }).children].map(step => step.textContent)).toEqual(["90,0%", "87,5%", "85,0%"].map((percent, i) => `${all[i].name}Juara ${i + 1}${percent}`));
    expect(screen.getByRole("list", { name: "Peringkat berikutnya" }).children).toHaveLength(3);
    expect(whole.textContent).not.toMatch(/poin|BOD/i);
    const phone = render(<LiveScreen initial={{ ...base, voting: false, podium: { count: 6, opened: 2, rows: all.slice(4) } }} feedUrl={null} />).container.textContent!;
    expect(phone).toContain("Peringkat 5");
    expect(phone).not.toContain(all[0].name);
  });

  it("Karaoke, putaran kedua: hanya urutan putaran itu, dan tidak mengajak menilai", () => {
    const base = sampleLayar("karaoke", NOW) as KaraokeLayar;
    const again = base.turns.slice(0, 2).map((turn, i) => ({ ...turn, id: `ulang-${i}`, order: 7 + i, round: 2, status: "menunggu" as const }));
    const view: KaraokeLayar = { ...base, mode: "jadwal", voting: false, voters: [], turns: [...base.turns.map(turn => ({ ...turn, status: "selesai" as const })), ...again], activeId: "ulang-0" };
    const { container } = render(<LayarTv initial={view} feedUrl={null} />);
    expect(container.querySelectorAll("[class*=listRow], li").length).toBeLessThanOrEqual(2);
    expect(container.textContent).toContain("tanpa nilai");
    expect(container.textContent).not.toContain("Cara menilai");
  });

  it("Karaoke, vote Favorit: who voted but never for whom, then the winner with its share", () => {
    const base = sampleLayar("karaoke", NOW) as KaraokeLayar;
    const teams = base.teams.map(({ number, name }) => ({ id: `k${number}`, number, name }));
    const favorit = { phase: "buka" as const, onScreen: true, teams, voted: 2, total: 40, winners: [] };
    const both = (patch: object) => { cleanup(); const initial = { ...base, voting: false, mode: "selesai" as const, total: 40, voters: base.voters.slice(0, 2), favorit: { ...favorit, ...patch } }; const phone = render(<LiveScreen initial={initial} feedUrl={null} />).container.textContent!; cleanup(); return [tv(initial).container.textContent!, phone]; };
    for (const text of both({})) { expect(text).toContain("Siapa favoritmu?"); expect(text).toContain("2 dari 40 sudah memilih"); }
    for (const team of teams) expect(both({})[0]).not.toContain(team.name);
    for (const text of both({ phase: "tutup" })) expect(text).toContain("Siapa favoritnya?");
    const winners = teams.slice(0, 2).map(team => ({ ...team, votes: 10, percent: 38.5 }));
    const [screenText, phoneText] = both({ phase: "umum", winners });
    expect(screenText).toContain(`${teams[0].name} dan ${teams[1].name}`);
    expect(screenText).toContain("38,5%");
    expect(phoneText).toContain(teams[1].name);
    expect(both({ onScreen: false })[0]).not.toContain("Siapa favoritmu?");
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
