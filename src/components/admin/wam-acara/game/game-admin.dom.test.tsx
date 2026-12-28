import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { GameAdminData } from "@/lib/main-wam/admin/game-data";
import { LAYAR_GAMES, TV_TITLES, type LayarLink } from "@/lib/main-wam/layar";
import { KARAOKE_CRITERIA } from "@/lib/main-wam/karaoke";
import { STAGE_VOTE } from "@/lib/main-wam/vote";
import { layarPath, mainWamAdminApi } from "@/lib/routes";

/*
 * Admin WAM 2026 → Game dan WLM: with real data the page shows empty states with a context icon
 * (never sample data), sends one change at a time and shows what the server answered; a refusal
 * stays on screen and nothing changes. Without data (dev preview) it shows the samples and saves nothing.
 */
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
const { GameAdmin } = await import("./GameAdmin");
// jsdom has no modal dialog: open and close by the attribute, as in the other Admin tests.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const empty = (over: Partial<GameAdminData> = {}): GameAdminData => ({
  spots: [], gtsSessions: [], rides: [], bingo: [], bingoSettings: { aiPass: 85, aiReview: 50, maxRetries: 5 },
  groups: [{ id: uuid(1), number: 1, name: "OPUS" }, { id: uuid(2), number: 2, name: "HAIKU" }],
  turns: [], karaoke: { includeStandings: true, bodWeight: 60, criteria: KARAOKE_CRITERIA }, votes: [], flexible: true, bank: true, totalVoters: 0, wlm: [], layar: [], ...over,
});
const answer = (body: unknown, status = 200) => vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

describe("Game dan WLM with real data", () => {
  it("gives each game its own TV link, and replaces them all after a confirmation", async () => {
    const link = (game: LayarLink["game"], key: string): LayarLink => ({ game, title: TV_TITLES[game], path: layarPath(key, game) });
    const fetch = answer({ ok: true, data: empty({ layar: LAYAR_GAMES.map(game => link(game, "baru")) }), message: "ok" });
    render(<GameAdmin initial={empty({ layar: LAYAR_GAMES.map(game => link(game, "lama")) })} />);
    expect(screen.getByRole("link", { name: "Buka layar" }).getAttribute("href")).toBe("/layar/lama/guess-the-spot");
    fireEvent.click(screen.getByRole("tab", { name: "Vote" }));
    expect(screen.getByRole("link", { name: "Buka layar" }).getAttribute("href")).toBe("/layar/lama/vote");
    fireEvent.click(screen.getByRole("button", { name: "Ganti tautan" }));
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Ganti tautan" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "Buka layar" }).getAttribute("href")).toBe("/layar/baru/vote"));
    expect(JSON.parse(String((fetch.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({ action: "layar_ganti" });
    fireEvent.click(screen.getByRole("tab", { name: "Poin WLM" }));
    expect(screen.queryByRole("link", { name: "Buka layar" })).toBeNull();
  });

  const clues = [1, 2, 3, 4, 5].map(n => ({ text: `Clue ${n}`, imageUrl: null }));
  const spot = (n: number, name: string, over: Partial<GameAdminData["spots"][number]> = {}) => ({ id: uuid(n), name, category: "teman" as const, imageUrl: "/foto.jpg", distractors: [], clues, active: true, ...over });
  const slots = (ids: number[]) => ids.map((n, i) => ({ level: i + 1, label: `Tingkat ${i + 1}`, grid: 4 + i, targetSec: 60, pointsFast: 45, pointsSlow: 27, guessBonus: 50, spotId: uuid(n) }));
  const person = (over: Partial<GameAdminData> = {}) => empty({
    spots: [spot(10, "Raka Wiratama"), spot(11, "Rina Contoh"), spot(12, "Dewi Contoh"), spot(13, "Seno Contoh"), spot(14, "Alun-Alun", { category: "lokasi" })],
    gtsSessions: [{ id: uuid(20), title: "Guess the Person", status: "belum", window: "", note: "", autoOpenAt: null, levels: slots([10, 11]), extras: [{ spotId: uuid(12), hard: false }] }], ...over,
  });

  const places = () => {
    const data = person();
    return { ...data, spots: data.spots.map((item, i) => (i < 4 ? { ...item, category: "lokasi" as const } : { ...item, category: "teman" as const })), gtsSessions: data.gtsSessions.map(session => ({ ...session, title: "Guess the Spot" })) };
  };

  it("adds questions to a game's bank: only ones of its kind that are not in it yet, and says how many keep seatmates apart", async () => {
    const fetch = answer({ ok: true, data: places(), message: "ok" });
    render(<GameAdmin initial={places()} />);
    expect(screen.getByText(/Siap dimainkan: 3 soal mudah, 0 soal sulit/).textContent).toContain("minimal 4 soal mudah");
    const pick = screen.getByLabelText("Soal baru Guess the Spot");
    expect(within(pick).getAllByRole("option").map(option => option.textContent)).toEqual(["Pilih foto", "Seno Contoh"]);
    fireEvent.change(pick, { target: { value: uuid(13) } });
    fireEvent.change(screen.getByLabelText("Tingkat soal baru Guess the Spot"), { target: { value: "sulit" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah soal" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toEqual({ action: "gts_bank_save", sessionId: uuid(20), spotId: uuid(13), hard: true });
  });

  it("shows Guess the Person as people without boards or kinds, and counts only the ones with a face and five clues", async () => {
    const data = person();
    const fetch = answer({ ok: true, data, message: "ok" });
    render(<GameAdmin initial={{ ...data, spots: data.spots.map(item => (item.id === uuid(12) ? { ...item, clues: clues.slice(0, 3) } : item)) }} />);
    expect(screen.getByText(/Siap dimainkan: 2 orang\./).textContent).toContain("minimal 4 orang");
    expect(screen.queryByText("Kisi")).toBeNull();
    expect(screen.queryByLabelText("Tingkat soal baru Guess the Person")).toBeNull();
    expect(screen.getByText("3 dari 5 clue, belum dimainkan")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Soal baru Guess the Person"), { target: { value: uuid(13) } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah orang" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toEqual({ action: "gts_bank_save", sessionId: uuid(20), spotId: uuid(13), hard: false });
  });

  it("saves the words participants read and the time Guess the Person opens by itself, in WIB", async () => {
    const fetch = answer({ ok: true, data: person(), message: "ok" });
    const { unmount } = render(<GameAdmin initial={person()} />);
    expect((screen.getByRole("button", { name: "Simpan waktu main" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Keterangan untuk peserta Guess the Person"), { target: { value: "Setelah makan siang." } });
    fireEvent.change(screen.getByLabelText("Buka otomatis (WIB, boleh kosong)"), { target: { value: "2027-01-05T13:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan waktu main" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toEqual({ action: "gts_session_play", id: uuid(20), note: "Setelah makan siang.", autoOpenAt: "2027-01-05T06:00:00.000Z" });
    unmount();
    render(<GameAdmin initial={places()} />);
    expect(screen.queryByLabelText("Buka otomatis (WIB, boleh kosong)")).toBeNull();
  });

  it("takes a question out of the bank, and before the migration shows the bank as waiting", async () => {
    const fetch = answer({ ok: true, data: person(), message: "ok" });
    const { unmount } = render(<GameAdmin initial={person()} />);
    fireEvent.click(screen.getByRole("button", { name: "Lepas Dewi Contoh dari Guess the Person" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toEqual({ action: "gts_bank_remove", sessionId: uuid(20), spotId: uuid(12) });
    unmount();
    render(<GameAdmin initial={person({ bank: false })} />);
    expect(screen.queryByRole("button", { name: "Tambah orang" })).toBeNull();
    expect(screen.getAllByText(/menunggu pembaruan database/)).toHaveLength(2);
  });

  const sentBody = (fetch: ReturnType<typeof answer>) => JSON.parse(String((fetch.mock.calls[0] as [string, RequestInit])[1].body));

  it("makes a vote of a pasted list, with its own criteria, percentages and jury share", async () => {
    const fetch = answer({ ok: true, data: empty(), message: "ok" });
    render(<GameAdmin initial={empty()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Vote" }));
    fireEvent.click(screen.getByRole("button", { name: /Tambah vote$/ }));
    fireEvent.change(screen.getByLabelText("Judul vote"), { target: { value: "Yel-yel" } });
    expect(screen.getByLabelText("Pilihan 1")).toHaveProperty("value", "OPUS");
    fireEvent.click(screen.getByRole("button", { name: "Kosongkan" }));
    fireEvent.paste(screen.getByLabelText("Pilihan 1"), { clipboardData: { getData: () => "Rimba, Awan\nSamudra" } });
    fireEvent.click(screen.getByRole("radio", { name: /Atur persen juri dan peserta/ }));
    fireEvent.change(screen.getByLabelText("Peserta (%)"), { target: { value: "70" } });
    for (const label of ["Suara", "Gerak"]) {
      fireEvent.click(screen.getByRole("button", { name: /Tambah kriteria/ }));
      const fields = screen.getAllByPlaceholderText("Nama kriteria");
      fireEvent.change(fields[fields.length - 1], { target: { value: label } });
    }
    fireEvent.click(screen.getByLabelText("Atur persen tiap kriteria"));
    fireEvent.change(screen.getByLabelText("Persen Suara"), { target: { value: "80" } });
    expect(screen.getByText("Jumlah 130%")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Simpan vote" })).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Persen Gerak"), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan vote" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toMatchObject({
      action: "vote_save", title: "Yel-yel", options: [{ label: "Rimba" }, { label: "Awan" }, { label: "Samudra" }],
      settings: { turns: false, bodWeight: 30, criteria: { even: false, list: [{ label: "Suara", weight: 80 }, { label: "Gerak", weight: 20 }] } },
    });
  });

  it("keeps an option's id when it is renamed, and copies a vote without them", async () => {
    const vote = { id: uuid(30), title: "Penampilan", description: "", durationMin: 5, status: "belum" as const, voters: 0, options: [{ id: uuid(31), label: "OPUS" }, { id: uuid(32), label: "HAIKU" }], settings: STAGE_VOTE };
    const fetch = answer({ ok: true, data: empty({ votes: [vote] }), message: "ok" });
    render(<GameAdmin initial={empty({ votes: [vote] })} />);
    fireEvent.click(screen.getByRole("tab", { name: "Vote" }));
    expect(screen.getByText(/Bergiliran · Juri BOD 60%, peserta 40%/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ubah/ }));
    fireEvent.change(screen.getByLabelText("Pilihan 1"), { target: { value: "Tim OPUS" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan vote" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch).options).toEqual([{ id: uuid(31), label: "Tim OPUS" }, { id: uuid(32), label: "HAIKU" }]);
    fireEvent.click(await screen.findByRole("button", { name: "Salin Penampilan" }));
    expect(screen.getByLabelText("Judul vote")).toHaveProperty("value", "Penampilan (salinan)");
  });

  it("before the migration offers only what can be saved", () => {
    render(<GameAdmin initial={empty({ flexible: false })} />);
    fireEvent.click(screen.getByRole("tab", { name: "Vote" }));
    fireEvent.click(screen.getByRole("button", { name: /Tambah vote$/ }));
    expect(screen.queryByRole("button", { name: "Tambah vote penampilan" })).toBeNull();
    expect(screen.queryByText("Siapa yang menilai")).toBeNull();
    expect(screen.queryByRole("button", { name: /Tambah kriteria/ })).toBeNull();
  });

  it("saves the Karaoke criteria under their own names", async () => {
    const fetch = answer({ ok: true, data: empty(), message: "ok" });
    render(<GameAdmin initial={empty()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Karaoke/ }));
    fireEvent.change(screen.getByLabelText("Kriteria 2"), { target: { value: "Kostum" } });
    fireEvent.change(screen.getByLabelText("Kriteria 4"), { target: { value: "Kompak" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan pengaturan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toMatchObject({ action: "karaoke_state", bodWeight: 60, criteria: { even: false, list: [{ id: "vocal", label: "Teknik Vokal", weight: 40 }, { id: "stage", label: "Kostum", weight: 25 }, { id: "creativity" }, { id: "teamwork", label: "Kompak", weight: 15 }] } });
  });

  it("saves equal Karaoke votes, or a share for the BOD jury", async () => {
    const fetch = answer({ ok: true, data: empty(), message: "ok" });
    render(<GameAdmin initial={empty()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Karaoke/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Semua suara setara/ }));
    expect(screen.queryByLabelText("Juri BOD (%)")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Simpan pengaturan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toMatchObject({ action: "karaoke_state", bodWeight: null });
    fireEvent.click(screen.getByRole("radio", { name: /Atur persen/ }));
    expect(screen.getByLabelText("Juri BOD (%)")).toHaveProperty("value", "60");
  });

  it("shows empty states and no sample content", () => {
    render(<GameAdmin initial={empty()} />);
    expect(screen.getByText("Belum ada spot")).toBeTruthy();
    expect(screen.getByText("Belum ada game")).toBeTruthy();
    expect(screen.queryByText(/Alun-Alun Kota Batu/)).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "BNS DOSE Experience" }));
    expect(screen.getByText("0 dari 16 kotak sudah terisi.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Isi/ })).toHaveLength(16);
  });

  it("asks a colleague for the name and five clues, without pengecoh", async () => {
    const fetch = answer({ ok: true, data: empty() });
    render(<GameAdmin initial={empty({ wlm: [{ employeeId: uuid(30), name: "Raka Wiratama", group: "BINTANG", personal: 0 }] })} />);
    fireEvent.click(screen.getByRole("button", { name: /Tambah spot/ }));
    fireEvent.change(screen.getByLabelText("Pengecoh 1"), { target: { value: "Bukan orang" } });
    fireEvent.change(screen.getByLabelText("Kategori"), { target: { value: "teman" } });
    expect(screen.queryByLabelText("Pengecoh 1")).toBeNull();
    fireEvent.change(screen.getByLabelText("Nama lengkap"), { target: { value: "Raka Wiratama" } });
    [1, 2, 3, 4, 5].forEach(n => fireEvent.change(screen.getByLabelText(`Clue ${n}`), { target: { value: `Kebiasaan ${n}` } }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan spot" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(JSON.parse(String((fetch.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({
      action: "spot_save", name: "Raka Wiratama", category: "teman", distractors: [], active: true, clues: [1, 2, 3, 4, 5].map(n => `Kebiasaan ${n}`),
    });
  });

  it("saves a new spot and shows the server's page", async () => {
    const saved = empty({ spots: [{ id: uuid(10), name: "Museum Angkut", category: "lokasi", imageUrl: null, clues: [], distractors: ["A"], active: true }] });
    const fetch = answer({ ok: true, data: saved, message: "ok" });
    render(<GameAdmin initial={empty()} />);
    fireEvent.click(screen.getByRole("button", { name: /Tambah spot/ }));
    expect(screen.getByText("Simpan dulu, lalu tambahkan foto.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Nama jawaban"), { target: { value: "Museum Angkut" } });
    fireEvent.change(screen.getByLabelText("Pengecoh 1"), { target: { value: "A" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan spot" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Museum Angkut"));
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(mainWamAdminApi.game);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ action: "spot_save", name: "Museum Angkut", category: "lokasi", distractors: ["A"], active: true });
    expect(screen.getByText("Museum Angkut")).toBeTruthy();
    expect(screen.queryByText("Belum ada spot")).toBeNull();
  });

  it("keeps a refusal on screen and changes nothing", async () => {
    answer({ ok: false, message: "Kelompok tidak ditemukan." }, 422);
    render(<GameAdmin initial={empty()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Karaoke Battle" }));
    fireEvent.click(screen.getByRole("button", { name: /Tambah penampilan/ }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan penampilan" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Kelompok tidak ditemukan."));
    expect(screen.getByText("Belum ada jadwal tampil")).toBeTruthy();
  });

  it("reaches Kuis live only through the page tab, not a second pill inside Game", () => {
    render(<GameAdmin initial={empty()} />);
    expect(screen.getAllByRole("tab").map(tab => tab.textContent)).toEqual(["Game di kereta", "Karaoke Battle", "BNS DOSE Experience", "The Time Bank Race", "Vote", "Poin WLM"]);
    expect(screen.queryByText(/Kuis live/)).toBeNull();
  });

  it("asks before every delete, naming the item, and sends nothing on Batal", async () => {
    const spot = { id: uuid(10), name: "Museum Angkut", category: "lokasi" as const, imageUrl: null, clues: [], distractors: ["A"], active: true };
    const fetch = answer({ ok: true, data: empty(), message: "ok" });
    render(<GameAdmin initial={empty({ spots: [spot] })} />);
    fireEvent.click(screen.getByRole("button", { name: "Hapus Museum Angkut" }));
    const ask = await screen.findByRole("dialog", { name: "Hapus spot Museum Angkut?" });
    expect(ask.textContent).toContain("Tidak bisa dibatalkan.");
    fireEvent.click(within(ask).getByRole("button", { name: "Batal" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Hapus Museum Angkut" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Hapus spot Museum Angkut?" })).getByRole("button", { name: "Hapus spot" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String((fetch.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({ action: "spot_delete", id: uuid(10) });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("dihapus"));
  });
});

describe("Game dan WLM in the dev preview", () => {
  it("shows the sample data and sends nothing", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    render(<GameAdmin preview />);
    expect(screen.queryByText("Belum ada spot")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Vote" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Hapus/ })[0]);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Hapus sesi vote" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Pratinjau: perubahan tidak disimpan."));
    expect(fetch).not.toHaveBeenCalled();
  });
});
