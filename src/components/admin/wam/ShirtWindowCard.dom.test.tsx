// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShirtWindowCard } from "./ShirtWindowCard";

// The card reads the clock after saving: the test's day is 18 Dec 2026, whatever today is.
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-18T00:00:00Z") }); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const closed = { enabled: false, opensAt: null, closesAt: null };
const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

describe("ShirtWindowCard", () => {
  it("starts switched off, saying so, with nothing to save", () => {
    render(<ShirtWindowCard initial={closed} nowIso="2026-12-18T00:00:00Z" />);
    expect(screen.getByText("Dimatikan. Peserta belum bisa memilih.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Simpan pengaturan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("sends the switch and the moments as WIB when saving, then reports what it is doing", async () => {
    const fetchMock = answer({ ok: true, message: "Tersimpan. Sedang buka, tutup 20 Desember 17:00 WIB.", data: { window: { enabled: true, opensAt: null, closesAt: "2026-12-20T10:00:00.000Z" } } });
    vi.stubGlobal("fetch", fetchMock);
    render(<ShirtWindowCard initial={closed} nowIso="2026-12-18T00:00:00Z" />);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText(/Tutup otomatis/), { target: { value: "2026-12-20T17:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan pengaturan" }));
    await waitFor(() => expect(screen.getByText(/Tersimpan\. Sedang buka/)).toBeTruthy());
    const call = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0];
    expect(call[1].method).toBe("PUT");
    expect(JSON.parse(String(call[1].body))).toEqual({ enabled: true, opensAt: null, closesAt: "2026-12-20T17:00:00+07:00" });
    expect(screen.getAllByText("Sedang buka").length).toBeGreaterThan(0);
  });

  it("will not save an end that is not after the start", () => {
    render(<ShirtWindowCard initial={closed} nowIso="2026-12-18T00:00:00Z" />);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText(/Mulai/), { target: { value: "2026-12-20T10:00" } });
    fireEvent.change(screen.getByLabelText(/Tutup otomatis/), { target: { value: "2026-12-19T10:00" } });
    expect(screen.getByText("Waktu tutup harus setelah waktu mulai.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Simpan pengaturan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the server's refusal and keeps what was typed", async () => {
    vi.stubGlobal("fetch", answer({ ok: false, message: "Pengaturan menunggu tabel pw_settings." }, 503));
    render(<ShirtWindowCard initial={closed} nowIso="2026-12-18T00:00:00Z" />);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Simpan pengaturan" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("pw_settings"));
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
  });
});
