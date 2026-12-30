import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { AwardAdminData } from "@/lib/main-wam/award-seating";
import { MejaAwardAdmin } from "./MejaAwardAdmin";

/* Admin WAM 2026 → Meja Award Night: tables by seat, the guests without a table, Bagikan otomatis after a confirm, and a move. Fake names. */

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const RANI = "8f14e45f-ceea-467f-a8f5-6a7e3c2b1d01";
const BUDI = "8f14e45f-ceea-467f-a8f5-6a7e3c2b1d02";
const SARI = "8f14e45f-ceea-467f-a8f5-6a7e3c2b1d03";
const data = (): AwardAdminData => ({
  migrated: true, guests: 3,
  tables: [
    { number: 1, label: "BOD", zone: "depan", sort: 1, seats: [{ employeeId: RANI, name: "Rani Ayu", department: "Finance", group: "", bod: true, seat: 1 }] },
    { number: 2, label: "OPUS", zone: "umum", sort: 2, seats: [{ employeeId: BUDI, name: "Budi Santoso", department: "Ops", group: "OPUS", bod: false, seat: 1 }] },
  ],
  unseated: [{ employeeId: SARI, name: "Sari Dewi", department: "HR", group: "OPUS", bod: false }],
});
const ok = (message: string) => new Response(JSON.stringify({ data: data(), message }), { status: 200 });

describe("Meja Awarding Night (admin)", () => {
  it("shows each table with its seats and the guests without a table", () => {
    render(<MejaAwardAdmin initial={data()} />);
    expect(screen.getByRole("heading", { name: "Meja 1 · BOD" })).toBeTruthy();
    expect(screen.getByText("Rani Ayu")).toBeTruthy();
    expect(screen.getByText("BOD · Finance")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Belum punya meja (1)" })).toBeTruthy();
    expect(screen.getByText("Sari Dewi")).toBeTruthy();
    // Only the BOD's table carries a plain "Dekat panggung"; no Depan or Umum pill.
    expect(screen.getAllByText("Dekat panggung")).toHaveLength(1);
    expect(screen.queryByText("Depan")).toBeNull();
    expect(screen.queryByText("Umum")).toBeNull();
  });

  it("Bagikan otomatis asks first, then replaces the plan", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok("3 tamu dibagikan ke 2 meja."));
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<MejaAwardAdmin initial={data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Bagikan otomatis" }));
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Bagikan otomatis" }));
    await waitFor(() => expect(screen.getByText("3 tamu dibagikan ke 2 meja.")).toBeTruthy());
    expect(confirm.mock.calls[1][0]).toContain("diganti seluruhnya");
    expect(confirm.mock.calls[1][0]).toContain("Satu meja untuk satu kelompok, BOD bersama kelompoknya.");
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ action: "bagikan" });
  });

  it("moves a guest to another table: a taken seat is a swap", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok("Kursi ditukar."));
    render(<MejaAwardAdmin initial={data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pindah Rani Ayu" }));
    fireEvent.change(screen.getByLabelText("Meja"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Kursi"), { target: { value: "1" } });
    expect(screen.getByText("Kursi ini terisi Budi Santoso; keduanya bertukar kursi.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tukar kursi" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ action: "pindah", employeeId: RANI, table: 2, seat: 1 });
  });

  it("before the migration: says it waits", () => {
    render(<MejaAwardAdmin initial={{ migrated: false, tables: [], unseated: [], guests: 0 }} />);
    expect(screen.getByText("Menunggu pembaruan sistem")).toBeTruthy();
  });
});
