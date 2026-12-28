import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ChoiceResult } from "@/lib/main-wam/pilihan";
import { mainWamAdminApi } from "@/lib/routes";
import { ChoicesAdmin } from "./ChoicesAdmin";

/* Admin WAM 2026 → Pilihan peserta: a hidden choice is shown (with or without a notification) and hidden again, and who picked what. */

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const NOW = "2026-12-30T03:00:00Z";
const choice = (over: Partial<ChoiceResult> = {}): ChoiceResult => ({
  id: "00000000-0000-4000-8230-000000000001", title: "Menu kereta berangkat", mode: "satu", maxPicks: 1, closesAt: "2027-01-03T11:00:00Z", closed: false, createdAt: NOW, by: null,
  audience: "Penumpang kereta berangkat", answered: 1, reached: 2, total: null, active: false, forAll: true, testing: false, editable: true,
  options: [
    { id: "a", label: "Nasi Campur Ayam", detail: "", stock: null, taken: 1, left: null, full: false, mine: false, image: "/wam/makan/nasi-campur-ayam.webp", people: [{ id: "p1", name: "Rani Contoh", department: "CoE" }] },
    { id: "b", label: "Nasi Campur Daging Bali", detail: "", stock: null, taken: 0, left: null, full: false, mine: false, people: [] },
  ],
  waiting: [{ id: "p2", name: "Bima Contoh", department: "Finance" }], ...over,
});
const answer = (result: ChoiceResult, notified: number | null, message: string) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true, data: { result, notified }, message }), { status: 200 }));
const sent = (fetcher: ReturnType<typeof answer>) => ({ url: fetcher.mock.calls[0][0], body: JSON.parse(String(fetcher.mock.calls[0][1]?.body)) });

describe("Pilihan peserta (admin)", () => {
  it("shows a hidden choice without a notification unless asked", async () => {
    const fetcher = answer(choice({ active: true }), null, "Tampil untuk peserta.");
    render(<ChoicesAdmin initial={{ migrated: true, choices: [choice()] }} now={NOW} />);
    expect(screen.getByText("Tersembunyi")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan ke peserta" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Menu kereta berangkat: Tampil untuk peserta."));
    expect(sent(fetcher)).toEqual({ url: mainWamAdminApi.choice(choice().id), body: { action: "aktif", notify: false } });
    expect(screen.getByText("Tampil")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sembunyikan" })).toBeTruthy();
  });

  it("asks for a notification when ticked, and says when it did not go out", async () => {
    const fetcher = answer(choice({ active: true }), 0, "Tampil untuk peserta, tetapi notifikasinya belum terkirim.");
    render(<ChoicesAdmin initial={{ migrated: true, choices: [choice()] }} now={NOW} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Kirim notifikasi saat ditampilkan" }));
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan ke peserta" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/belum terkirim/));
    expect(sent(fetcher).body).toEqual({ action: "aktif", notify: true });
  });

  it("names who picked what and who has not", () => {
    render(<ChoicesAdmin initial={{ migrated: true, choices: [choice({ active: true })] }} now={NOW} />);
    expect(screen.getByText("Rani Contoh")).toBeTruthy();
    expect(screen.getByText("Belum memilih: 1 orang")).toBeTruthy();
    expect(screen.getByText("Bima Contoh")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Unduh daftar" }).getAttribute("href")).toBe(mainWamAdminApi.choiceExport(choice().id));
  });

  it("cannot be shown past its closing time, and waits for the migration", () => {
    render(<ChoicesAdmin initial={{ migrated: true, choices: [choice({ closed: true, closesAt: "2026-12-29T11:00:00Z" })] }} now={NOW} />);
    expect((screen.getByRole("button", { name: "Tampilkan ke peserta" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    render(<ChoicesAdmin initial={{ migrated: false, choices: [] }} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Menunggu pembaruan sistem" })).toBeTruthy();
  });
});
