// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MealsAdmin } from "@/components/admin/wam-acara/makan/MealsAdmin";
import { LangProvider } from "@/components/main-wam/i18n";
import { ToastProvider } from "@/components/main-wam/ui";
import { translator } from "@/lib/main-wam/i18n";
import { MEALS, mealsResult, questionsOf, type MealsBoard, type MealsView } from "@/lib/main-wam/makan";
import { MealsHomeCard } from "./MealsHomeCard";
import { MealsPage } from "./MealsScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/makan", useSearchParams: () => new URLSearchParams() }));

const CLOSES = "2026-12-31T16:59:00Z";
const upTo = (days: number) => Object.fromEntries(MEALS.slice(0, days).flatMap(meal => questionsOf(meal).map(group => [group.id, group.options[0].id])));
const view = (days = 0, closed = false): MealsView => ({ closesAt: CLOSES, closed, menu: MEALS, picks: upTo(days), again: {} });
const show = (meals: MealsView | null) => render(<LangProvider lang="id"><ToastProvider><MealsPage meals={meals} /></ToastProvider></LangProvider>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole("radiogroup", { name: new RegExp(group) })).getByRole("radio", { name }));

let status = 200;
let body: Record<string, unknown>;
const calls = vi.fn();
beforeEach(() => {
  status = 200; body = { ok: true, data: { meals: view() }, message: "Pilihanmu tersimpan." }; calls.mockClear();
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => { calls(url, init?.method, init?.body && JSON.parse(String(init.body))); return new Response(JSON.stringify(body), { status }); });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Vote menu makan", () => {
  it("names what is missing, saves a whole day, and goes on to the next", async () => {
    show(view());
    pick("Makanan", "Nasi Campur Daging Bali");
    fireEvent.click(button("Simpan, lanjut ke Day 2"));
    expect(screen.getAllByText("Belum dipilih")).toHaveLength(2);
    expect(calls).not.toHaveBeenCalled();
    pick("Minuman", "Teh"); pick("Panas atau dingin", "Dingin");
    fireEvent.click(button("Simpan, lanjut ke Day 2"));
    expect(await screen.findByRole("heading", { name: "Makan Siang Day 2" })).toBeTruthy();
    expect(calls).toHaveBeenCalledWith("/api/wam/acara/makan", "POST", { meal: "d1", picks: { "d1-makanan": "nasi-campur-daging-bali", "d1-minuman": "teh", "d1-suhu": "dingin" } });
    expect(screen.getByText(/Minuman tidak disediakan/)).toBeTruthy();
    expect(button(/^Day 1/).textContent).toContain("tersimpan");
  });
  it("opens on the first day not chosen, ends on what was chosen, and one meal can change", async () => {
    show(view(2));
    expect(screen.getByRole("heading", { name: "Makan Siang Day 4" })).toBeTruthy();
    pick("Makanan", "Tuna"); pick("Minuman", "Setrup Djadoel"); pick("Panas atau dingin", "Panas");
    fireEvent.click(button("Simpan pilihan"));
    expect(await screen.findByText("Pilihanmu tersimpan")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Makan Siang Day 4" }).textContent).toContain("Sego Tempong TunaSetrup Djadoel panas");
    fireEvent.click(button("Ubah Makan Malam Day 1"));
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Nasi Campur Ayam" }).checked).toBe(true);
  });
  it("keeps the picks when saving fails, and turns read-only when the vote closed meanwhile", async () => {
    show(view(2));
    pick("Makanan", "Lele"); pick("Minuman", "Teh"); pick("Panas atau dingin", "Panas");
    status = 500; body = { ok: false, message: "Belum tersimpan." };
    fireEvent.click(button("Simpan pilihan"));
    expect(await screen.findByText("Belum tersimpan.")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Lele" }).checked).toBe(true);
    status = 409; body = { ok: false, message: "Vote menu sudah ditutup." };
    fireEvent.click(button("Simpan pilihan"));
    expect(await screen.findByText("Vote sudah ditutup")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Makan Siang Day 4" }).textContent).toContain("Tidak memilih");
    expect(screen.queryByRole("button", { name: /^Ubah/ })).toBeNull();
  });
  it("asks again when the menu changed, and brings the new menu when a save is refused", async () => {
    show({ ...view(0), again: { d1: "Rawon, Teh panas" } });
    expect(screen.getByText("Pilihanmu sebelumnya: Rawon, Teh panas.")).toBeTruthy();
    pick("Makanan", "Nasi Campur Ayam"); pick("Minuman", "Teh"); pick("Panas atau dingin", "Panas");
    const menu = MEALS.map((meal, index) => index ? meal : { ...meal, groups: [{ ...meal.groups[0], options: [{ id: "o-1", label: "Nasi Liwet" }] }] });
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => init?.method === "POST"
      ? new Response(JSON.stringify({ ok: false, message: "Pilih lagi." }), { status: 422 })
      : new Response(JSON.stringify({ ok: true, data: { meals: { ...view(0), menu } } })));
    fireEvent.click(button("Simpan, lanjut ke Day 2"));
    expect(await screen.findByRole("radio", { name: "Nasi Liwet" })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "Nasi Campur Ayam" })).toBeNull();
  });
  it("says when it is not open", () => { show(null); expect(screen.getByText("Vote menu belum dibuka")).toBeTruthy(); });
});

describe("Beranda's card", () => {
  const card = (meals: MealsView) => render(<LangProvider lang="id"><MealsHomeCard meals={meals} /></LangProvider>);
  it("leads to the vote, with words for each state", () => {
    for (const [meals, title, action] of [
      [view(), "Pilih menu makanmu", "Pilih sekarang"], [view(1), "Pilih menu makanmu", "Lanjut memilih"],
      [view(3), "Menu makanmu tersimpan", "Lihat atau ubah"], [view(2, true), "Menu makanmu", "Lihat pilihanku"]] as const) {
      card(meals);
      expect(screen.getByRole("article", { name: title })).toBeTruthy();
      expect(screen.getByRole("link", { name: action }).getAttribute("href")).toMatch(/\/makan$/);
      cleanup();
    }
  });
});

describe("Admin, Menu makan", () => {
  // jsdom has the <dialog> element but not its methods.
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) { this.open = false; };
  const people = [{ id: "a", name: "Ani Contoh", department: "CoE" }, { id: "b", name: "Bima Contoh", department: "HR" }];
  const board = (more: Partial<MealsBoard> = {}): MealsBoard => ({ migrated: true, active: true, closesAt: CLOSES, closed: false, testing: false, version: 0, editable: true, ...mealsResult(MEALS, people, new Map([["a", upTo(3)]]), translator("id")), ...more });
  it("shows the numbers and the names", () => {
    render(<MealsAdmin initial={board()} />);
    expect(screen.getByRole("heading", { name: "1 dari 2 peserta sudah lengkap" })).toBeTruthy();
    expect(screen.getByRole("row", { name: /Ani Contoh/ }).textContent).toContain("Nasi Campur Ayam, Teh panas");
    expect(within(screen.getByRole("row", { name: /Bima Contoh/ })).getAllByText("Belum memilih")).toHaveLength(3);
  });
  it("hides the vote and moves the closing time, in Jakarta time", async () => {
    body = { ok: true, data: board({ active: false }), message: "Disembunyikan." };
    render(<MealsAdmin initial={board()} />);
    const closing = screen.getByLabelText<HTMLInputElement>("Batas memilih (WIB)");
    expect(closing.value).toBe("2026-12-31T23:59");
    fireEvent.click(button("Sembunyikan dari peserta"));
    expect(await screen.findByRole("button", { name: "Tampilkan ke peserta" })).toBeTruthy();
    expect(calls).toHaveBeenLastCalledWith("/api/admin/wam2026/makan", "PATCH", { active: false });
    fireEvent.change(closing, { target: { value: "2027-01-02T12:00" } });
    fireEvent.click(button("Simpan batas"));
    expect(calls).toHaveBeenLastCalledWith("/api/admin/wam2026/makan", "PATCH", { closesAt: "2027-01-02T05:00:00.000Z" });
  });
  it("changes a menu, and saves over someone's choice only after naming them", async () => {
    render(<MealsAdmin initial={board()} />);
    fireEvent.click(button("Ubah menu Makan Malam Day 1"));
    const last = () => calls.mock.calls.at(-1) as [string, string, { accept: number; meal: (typeof MEALS)[number] }];
    fireEvent.click(button("Hapus Nasi Campur Ayam"));
    expect(button("Kembalikan Nasi Campur Ayam")).toBeTruthy();
    fireEvent.click(button("Tambah pilihan Makanan"));
    fireEvent.change(screen.getByLabelText("Nama pilihan 2 di Makanan"), { target: { value: "Nasi Liwet" } });
    fireEvent.click(button("Tambah pilihan Minuman")); // left empty: not sent
    body = { ok: true, data: { saved: false, affected: [{ id: "a", name: "Ani Contoh", before: "Nasi Campur Ayam, Teh panas" }] }, message: "Belum disimpan." };
    fireEvent.click(button("Simpan menu"));
    expect(await screen.findByRole("heading", { name: "1 orang perlu memilih lagi" })).toBeTruthy();
    expect(last().slice(0, 2)).toEqual(["/api/admin/wam2026/makan/menu", "PUT"]);
    expect(last()[2].accept).toBe(0);
    expect(last()[2].meal.groups[0].options.map(option => [option.label, option.gone])).toEqual([["Nasi Campur Daging Bali", undefined], ["Nasi Liwet", undefined], ["Nasi Campur Ayam", true]]);
    expect(last()[2].meal.groups[1].options).toHaveLength(2);
    body = { ok: true, data: { saved: true, board: board() }, message: "Menu tersimpan." };
    fireEvent.click(button("Tetap simpan"));
    expect(await screen.findByText("Menu tersimpan.")).toBeTruthy();
    expect(last()[2].accept).toBe(1);
  });
  it("says what is wrong, and does not lose a change by closing", () => {
    render(<MealsAdmin initial={board()} />);
    fireEvent.click(button("Ubah menu Makan Siang Day 2"));
    fireEvent.change(screen.getByLabelText("Tempat makan"), { target: { value: "" } });
    fireEvent.click(button("Simpan menu"));
    expect(screen.getByText("Isi tempat makan.")).toBeTruthy();
    expect(calls).not.toHaveBeenCalled();
    fireEvent.click(button("Batal"));
    expect(screen.getByText("Perubahanmu belum disimpan.")).toBeTruthy();
    fireEvent.click(button("Buang perubahan"));
    expect(screen.queryByLabelText("Tempat makan")).toBeNull();
  });
  it("cannot change the menu before its migration", () => { render(<MealsAdmin initial={board({ editable: false })} />); expect(screen.queryByRole("button", { name: /^Ubah menu/ })).toBeNull(); });
  it("waits for the migration", () => { render(<MealsAdmin initial={board({ migrated: false })} />); expect(screen.getByText("Menunggu pembaruan sistem")).toBeTruthy(); });
});
