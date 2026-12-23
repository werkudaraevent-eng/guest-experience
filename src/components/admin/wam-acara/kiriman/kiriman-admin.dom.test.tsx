import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { KirimanData } from "@/lib/main-wam/kiriman";
import { KirimanAdmin } from "./KirimanAdmin";

/* Admin WAM 2026 → Kiriman spesial: the two cards, the edit sheet, a test to the penguji, and the open rate with a reminder. */

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const data = (over: Partial<KirimanData["sends"][number]> = {}): KirimanData => ({
  migrated: true, reach: { penguji: 5, semua: 60 },
  sends: [
    { kind: "undangan", title: "Undanganmu sudah tiba", body: "Buka amplopmu di aplikasi WAM.", audience: "semua", sendAt: null, cardUntil: null, sentAt: null, sentCount: 0, testSentAt: null, opened: 0, unopened: 0, status: "draf", ...over },
    { kind: "wrapped", title: "WAM 2026 Wrapped-mu siap", body: "Empat hari di Kota Batu.", audience: "penguji", sendAt: null, cardUntil: null, sentAt: null, sentCount: 0, testSentAt: null, opened: 0, unopened: 0, status: "draf" },
  ],
});

describe("Kiriman spesial (admin)", () => {
  it("shows both kiriman with their audience and sends a test to the penguji", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ data: data({ testSentAt: "2027-01-07T07:00:00.000Z" }), message: "Uji coba terkirim ke 5 penguji." }), { status: 200 }));
    render(<KirimanAdmin initial={data()} />);
    expect(screen.getByRole("heading", { name: "Undangan Award Night" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "WAM 2026 Wrapped" })).toBeTruthy();
    expect(screen.getByText("Semua peserta (60 orang)")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Kirim ke penguji" })[0]);
    await waitFor(() => expect(screen.getByText("Uji coba terkirim ke 5 penguji.")).toBeTruthy());
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ action: "uji", kind: "undangan" });
  });

  it("after the send: how many opened, and a reminder for the rest", () => {
    render(<KirimanAdmin initial={data({ sentAt: "2027-01-07T08:00:00.000Z", sentCount: 57, opened: 41, unopened: 16, status: "terkirim" })} />);
    expect(screen.getByText("Dibuka 41 dari 57 penerima")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ingatkan 16 orang" })).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: "Kirim sekarang" })).toHaveLength(1);
  });

  it("the edit sheet saves the schedule in Jakarta time", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ data: data(), message: "Jadwal kiriman tersimpan." }), { status: 200 }));
    render(<KirimanAdmin initial={data()} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Ubah kiriman" })[0]);
    fireEvent.click(screen.getByLabelText("Jadwalkan"));
    fireEvent.change(screen.getByLabelText("Waktu kirim (WIB)"), { target: { value: "2027-01-07T15:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan jadwal" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(body).toMatchObject({ action: "simpan", kind: "undangan", audience: "semua", sendAt: "2027-01-07T08:00:00.000Z" });
  });

  it("before the migration: says it waits", () => {
    render(<KirimanAdmin initial={{ migrated: false, sends: [], reach: { penguji: 0, semua: 0 } }} />);
    expect(screen.getByText("Menunggu pembaruan sistem")).toBeTruthy();
  });
});
