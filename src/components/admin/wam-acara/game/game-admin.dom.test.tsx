import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { GameAdminData } from "@/lib/main-wam/admin/game-data";
import { LAYAR_GAMES, LAYAR_TITLES, type LayarLink } from "@/lib/main-wam/layar";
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
  battles: [], karaoke: { includeStandings: true, bodWeight: 60 }, votes: [], totalVoters: 0, wlm: [], layar: [], ...over,
});
const answer = (body: unknown, status = 200) => vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

describe("Game dan WLM with real data", () => {
  it("gives each game its own TV link, and replaces them all after a confirmation", async () => {
    const link = (game: LayarLink["game"], key: string): LayarLink => ({ game, title: LAYAR_TITLES[game], path: layarPath(key, game) });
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

  it("shows empty states and no sample content", () => {
    render(<GameAdmin initial={empty()} />);
    expect(screen.getByText("Belum ada spot")).toBeTruthy();
    expect(screen.getByText("Belum ada sesi")).toBeTruthy();
    expect(screen.queryByText(/Alun-Alun Kota Batu/)).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Night Bingo" }));
    expect(screen.getByText("0 dari 16 kotak sudah terisi.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Isi/ })).toHaveLength(16);
  });

  it("saves a new spot and shows the server's page", async () => {
    const saved = empty({ spots: [{ id: uuid(10), name: "Museum Angkut", category: "lokasi", imageUrl: null, distractors: ["A"], active: true }] });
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
    answer({ ok: false, message: "Pilih dua kelompok yang berbeda." }, 422);
    render(<GameAdmin initial={empty()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Karaoke Battle" }));
    fireEvent.click(screen.getByRole("button", { name: /Tambah pasangan/ }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan pasangan" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Pilih dua kelompok yang berbeda."));
    expect(screen.getByText("Belum ada pasangan tanding")).toBeTruthy();
  });

  it("reaches Kuis live only through the page tab, not a second pill inside Game", () => {
    render(<GameAdmin initial={empty()} />);
    expect(screen.getAllByRole("tab").map(tab => tab.textContent)).toEqual(["Guess the Spot", "Karaoke Battle", "Night Bingo", "Wahana JTP1", "Vote", "Poin WLM"]);
    expect(screen.queryByText(/Kuis live/)).toBeNull();
  });

  it("asks before every delete, naming the item, and sends nothing on Batal", async () => {
    const spot = { id: uuid(10), name: "Museum Angkut", category: "lokasi" as const, imageUrl: null, distractors: ["A"], active: true };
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
