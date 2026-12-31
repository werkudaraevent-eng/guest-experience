import axe from "axe-core";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FREE_MAX, sampleFreeView, type FreePhoto, type FreeView } from "@/lib/main-wam/foto-bebas";
import { ToastProvider } from "@/components/main-wam/ui";
import type { BingoBoard } from "@/lib/main-wam/bingo";
import { BingoControlScreen } from "../bingo/BingoControlScreen";
import { BingoScreen } from "../bingo/BingoScreen";
import { WahanaControlScreen } from "../wahana/WahanaControlScreen";

/* Wahana di luar daftar on the BNS screens: what a kelompok reads and sends, and the panitia's one queue. Invented names. */
const calls = vi.hoisted(() => ({ sent: [] as [string, unknown][] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/game/night-bingo" }));
vi.mock("../wahana/wahanaFoto", () => ({
  prepareWahanaPhoto: async () => new Blob(["x"]),
  uploadWahanaPhoto: async (_blob: Blob, start: (size: number) => Promise<unknown>, confirm: (body: object) => Promise<unknown>) => { await start(1); return confirm({ key: "k", token: "t", size: 1 }); },
}));
vi.mock("@/components/main-wam/peserta/request", async original => ({
  ...(await original<object>()),
  mwRequest: async (url: string, init: { json?: { name?: string } } = {}) => {
    calls.sent.push([url, init.json]);
    if (url.endsWith("/kelola/wahana?status=sah")) return { data: [RIDE], message: "" };
    if (url.endsWith("/kelola/wahana")) return { data: { ...CONTROL, queue: [RIDE] }, message: "Persetujuan dibatalkan." };
    if (url.endsWith("?status=sah")) return { data: { venue: "bns", items: [FREE] }, message: "" };
    return { data: url.endsWith("/kirim") ? { ...LIVE, photos: [photo(init.json!.name!, "ditinjau")] } : url.endsWith("/kelola/bingo") ? { mode: "nyata", hours: HOURS, items: [], reasons: [], sahCells: 0, groups: 1 } : url.includes("/kelola/") ? { venue: "bns", items: [] } : {}, message: "Foto disetujui." };
  },
}));
const photo = (name: string, status: FreePhoto["status"], note = ""): FreePhoto => ({ id: name, name, sender: "Arunika", status, note, at: "2027-01-06T18:20:00+07:00" });
const FREE = { id: "f1", name: "Kora Kora", groupLabel: "Kelompok 3 SAMUDRA", sender: "Arunika", at: "2027-01-06T18:20:00+07:00", photoUrl: null };
const RIDE = { id: "w1", rideName: "Scream Tower", points: 150, groupLabel: "Kelompok 1 OPUS", riderName: "Bestari", photographerName: "Arunika", at: "2027-01-07T10:20:00+07:00", photoUrl: null };
const CONTROL = { sample: false, ready: true, rides: [], queue: [] };
const LIVE: FreeView = { ...sampleFreeView("bns"), sample: false, points: 0, photos: [] };
const HOURS = { startsAt: "2027-01-06T16:40:00+07:00", endsAt: "2027-01-06T19:40:00+07:00" };
const board: BingoBoard = {
  mode: "demo", group: { id: "g", number: 3, name: "SAMUDRA" }, maxRetries: 5, canSubmit: true, hours: HOURS,
  cells: Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, row: Math.floor(i / 3), col: i % 3, category: "Rides", title: `Misi ${i + 1}`, points: 100, status: i === 4 ? "sah" : "kosong" })),
};
const show = (free: FreeView | null) => render(<ToastProvider><BingoScreen initial={board} free={free} /></ToastProvider>);
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); calls.sent = []; });

describe("on the BNS board", () => {
  it("reads as before without the feature, on a 3x3 board", () => {
    show(null);
    expect(screen.getByRole("group", { name: "Papan BNS Bingo Thriller 3 kali 3" })).toBeTruthy();
    expect(document.body.textContent).toContain("1/9");
    expect(document.body.textContent).toContain("Poin hanya dari 9 misi di papan ini.");
    expect(screen.queryByText("Wahana lain di BNS")).toBeNull();
  });

  it("adds its points to the team's total and tells why a photo was rejected", async () => {
    show({ ...LIVE, points: 50, photos: [photo("Kora Kora", "sah"), photo("Komidi Putar", "ditolak", "Foto buram atau gelap. Ambil ulang.")] });
    expect(screen.getByText("Poin tim").parentElement!.textContent).toContain("150");
    expect(screen.getByText("1/5 foto")).toBeTruthy();
    expect(screen.getByText("Foto buram atau gelap. Ambil ulang.")).toBeTruthy();
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
  });

  it("asks for the ride's name, then sends it with the photo", async () => {
    show(LIVE);
    fireEvent.click(screen.getByRole("button", { name: "Tidak ada di daftar? Tulis namanya" }));
    URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => undefined;
    fireEvent.change(document.querySelector("dialog input[type=file], [role=dialog] input[type=file]")!, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    fireEvent.click(await screen.findByRole("button", { name: "Kirim foto" }));
    expect(await screen.findByText("Tulis nama wahananya.")).toBeTruthy();
    expect(calls.sent).toEqual([]);
    fireEvent.change(screen.getByLabelText("Nama wahana atau game"), { target: { value: " Kora  Kora " } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim foto" }));
    await waitFor(() => expect(screen.getByText("Ditinjau")).toBeTruthy());
    expect(calls.sent.map(([, body]) => body)).toEqual([{ name: "Kora Kora", size: 1 }, { name: "Kora Kora", key: "k", token: "t", size: 1 }]);
  });

  it("lists the rides outside the board with their points, and sends one under its own name", async () => {
    show({ ...LIVE, photos: [photo("rodeo", "ditinjau")] });
    fireEvent.click(screen.getByRole("button", { name: /^Lihat semua/ }));
    const names = [...screen.getByRole("list", { name: "Wahana yang bisa difoto" }).querySelectorAll("button")].map(button => button.textContent);
    expect(names.every(text => text!.endsWith("+50"))).toBe(true);
    expect(names.some(text => /^(Rodeo|Gokart|Mini Bumper Car)/.test(text!))).toBe(false);
    expect(document.body.textContent).toContain("Tidak dihitung: Gokart (berbayar); Mini Bumper Car (khusus anak).");
    fireEvent.click(screen.getByRole("button", { name: /^Mega Disco/ }));
    expect(screen.queryByLabelText("Nama wahana atau game")).toBeNull();
    URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => undefined;
    fireEvent.change(document.querySelector("dialog input[type=file]")!, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    fireEvent.click(await screen.findByRole("button", { name: "Kirim foto" }));
    await waitFor(() => expect(calls.sent.map(([, body]) => body)).toEqual([{ name: "Mega Disco", size: 1 }, { name: "Mega Disco", key: "k", token: "t", size: 1 }]));
  });

  it("takes no more after five, nor outside the hours", async () => {
    show({ ...LIVE, photos: Array.from({ length: FREE_MAX }, (_, i) => photo(`Wahana ${i}`, "sah")) });
    expect(screen.queryByRole("button", { name: /Tulis namanya/ })).toBeNull();
    expect((screen.getByRole("button", { name: /Mega Disco/ }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    show({ ...LIVE, open: { startsAt: "2099-01-06T16:40:00+07:00", endsAt: "2099-01-06T20:40:00+07:00" } });
    expect(await screen.findByText(/^Dibuka /)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tulis namanya/ })).toBeNull();
  });
});

it("puts them in the panitia's one queue, counted together", async () => {
  render(<ToastProvider><BingoControlScreen initial={{ mode: "nyata", hours: HOURS, items: [], reasons: [], sahCells: 0, groups: 1 }}
    free={{ venue: "bns", items: [{ id: "f1", name: "Kora Kora", groupLabel: "Kelompok 3 SAMUDRA", sender: "Arunika", at: "2027-01-06T18:20:00+07:00", photoUrl: null }] }} /></ToastProvider>);
  expect(screen.getByText("Perlu dicek (1)")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Setujui/ }));
  await waitFor(() => expect(screen.getByText("Perlu dicek (0)")).toBeTruthy());
  expect(calls.sent.find(([, body]) => body)![1]).toEqual({ id: "f1", status: "sah" });
});

it("lets the panitia close the game there, after a question", async () => {
  calls.sent = [];
  render(<ToastProvider><BingoControlScreen initial={{ mode: "nyata", hours: { startsAt: "2020-01-06T16:40:00+07:00", endsAt: "2099-01-06T19:40:00+07:00" }, items: [], reasons: [], sahCells: 0, groups: 1, teams: [{ number: 1, name: "OPUS", done: 9, total: 9, finishedAt: "2027-01-06T18:52:00+07:00" }] }} /></ToastProvider>);
  expect(screen.getByText("Selesai 18.52")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tutup game" }));
  expect(calls.sent).toEqual([]);
  fireEvent.click(screen.getAllByRole("button", { name: "Tutup game" }).at(-1)!);
  await waitFor(() => expect(calls.sent[0]?.[1]).toEqual({ action: "tutup" }));
});

describe("taking an approval back", () => {
  const taps = () => screen.getAllByRole("button", { name: "Batalkan persetujuan" });

  it("Jatim Park: reads the approved photos when that list opens, asks, then puts the photo back in the queue", async () => {
    render(<ToastProvider><WahanaControlScreen initial={CONTROL} free={{ venue: "jtp1", items: [] }} /></ToastProvider>);
    expect(calls.sent).toEqual([]);
    fireEvent.click(screen.getByRole("radio", { name: "Disetujui" }));
    expect(await screen.findByText("Scream Tower")).toBeTruthy();
    expect(await screen.findByText("Kora Kora")).toBeTruthy();
    fireEvent.click(taps()[1]);
    expect(screen.getByText(/Foto Scream Tower milik Kelompok 1 OPUS tidak dihitung lagi/)).toBeTruthy();
    expect(calls.sent.filter(([, body]) => body)).toEqual([]);
    fireEvent.click(taps().at(-1)!);
    await waitFor(() => expect(screen.queryByText("Scream Tower")).toBeNull());
    expect(calls.sent.filter(([, body]) => body).map(([, body]) => body)).toEqual([{ action: "batal", submissionId: "w1" }]);
    expect(screen.getByText("Perlu dicek (1)")).toBeTruthy();
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
  });

  it("BNS: the photos outside the board are there too", async () => {
    render(<ToastProvider><BingoControlScreen initial={{ mode: "nyata", hours: HOURS, items: [], reasons: [], sahCells: 0, groups: 1 }} free={{ venue: "bns", items: [] }} /></ToastProvider>);
    fireEvent.click(await screen.findByRole("radio", { name: "Disetujui (1)" }));
    await screen.findByText("Kora Kora");
    fireEvent.click(taps()[0]);
    fireEvent.click(taps().at(-1)!);
    await waitFor(() => expect(screen.queryByText("Kora Kora")).toBeNull());
    expect(calls.sent.filter(([, body]) => body).map(([, body]) => body)).toEqual([{ id: "f1", status: "ditinjau" }]);
  });
});
