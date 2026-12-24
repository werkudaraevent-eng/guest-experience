import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { AwardPlanView } from "@/lib/main-wam/award-seating";
import { AwardSeatBox } from "./AwardSeat";

/* Mejamu in Detail sesi of Award Night: the table and seat, and the round-hall plan with the stage, the guest's chair and their tablemates. Fake names. */

vi.mock("next/navigation", () => ({
  usePathname: () => "/wam2026/agenda/s-1",
  useRouter: () => ({ back: vi.fn(), replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
afterEach(() => { cleanup(); });

const plan: AwardPlanView = {
  tables: [
    { number: 1, label: "BOD", zone: "depan", taken: [1, 2, 3, 4], mine: false },
    { number: 2, label: "OPUS", zone: "umum", taken: [1, 2, 3, 4, 5], mine: false },
    { number: 3, label: "OPUS", zone: "umum", taken: [1, 2, 3, 4], mine: true },
  ],
  mine: { table: 3, seat: 2, label: "OPUS", zone: "umum" },
  mates: [{ name: "Rani", seat: 1, me: false }, { name: "Sari", seat: 2, me: true }, { name: "Budi", seat: 3, me: false }, { name: "Dewi", seat: 4, me: false }],
};

describe("Mejamu", () => {
  it("shows the table and seat, then the plan in a sheet", () => {
    render(<AwardSeatBox plan={plan} />);
    expect(screen.getByRole("heading", { name: "Mejamu" })).toBeTruthy();
    expect(screen.getByText("Meja 3 · kursi 2 · OPUS")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat denah meja" }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByRole("img", { name: "Denah 3 meja bundar, panggung di atas. Mejamu nomor 3." })).toBeTruthy();
    expect(within(sheet).getByText("Panggung")).toBeTruthy();
    expect(sheet.querySelectorAll('[data-state="me"]')).toHaveLength(1);
    expect(sheet.querySelector('[data-table="3"] [data-state="me"]')?.getAttribute("data-seat")).toBe("2");
    const mates = within(sheet).getByRole("heading", { name: "Teman semeja" }).parentElement!;
    expect(within(mates).getAllByRole("listitem").map(item => item.textContent)).toEqual(["RaniKursi 1", "KamuKursi 2", "BudiKursi 3", "DewiKursi 4"]);
  });

  it("without a seat: says the committee has not set it, the plan still opens", () => {
    render(<AwardSeatBox plan={{ ...plan, mine: null, mates: [], tables: plan.tables.map(table => ({ ...table, mine: false })) }} />);
    expect(screen.getByText("Mejamu belum diatur panitia.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat denah meja" }));
    expect(screen.getByRole("img", { name: "Denah 3 meja bundar, panggung di atas." })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Teman semeja" })).toBeNull();
  });

  it("draws the hall like the venue: stage, dance floor and entrance, a BOD table with no front note or band", () => {
    render(<AwardSeatBox plan={{ ...plan, mine: { table: 1, seat: 1, label: "BOD", zone: "depan" } }} />);
    expect(screen.getByText("Meja 1 · kursi 1 · BOD")).toBeTruthy();
    expect(screen.queryByText(/Meja depan/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Lihat denah meja" }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Lantai dansa")).toBeTruthy();
    expect(within(sheet).getByText("Pintu masuk")).toBeTruthy();
    expect(within(sheet).queryByText("Depan")).toBeNull();
    // Every table drawn alike: one round table of the same size each.
    const radii = [...sheet.querySelectorAll("[data-table] > circle:not([data-seat])")].map(circle => circle.getAttribute("r"));
    expect(radii).toHaveLength(3);
    expect(new Set(radii).size).toBe(1);
  });
});
