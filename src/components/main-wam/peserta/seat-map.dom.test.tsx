import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { seatMapsOf } from "@/lib/main-wam/peserta/seat-map";
import { travelSteps } from "@/lib/main-wam/peserta/travel";
import { sampleTrips } from "@/lib/main-wam/sample";
import type { MwTripSeat } from "@/lib/main-wam/types";
import { TravelScreen } from "./saya/TravelScreen";

/* Perjalanan: "Detail kursi" on the train ticket opens the coach map (Kamu, Teman sebangku, the aisle). */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); });

const train = sampleTrips[1];
const people = new Map([
  ["me", { name: "Contoh Kamu", department: "Keuangan" }],
  ["a", { name: "Contoh Asa", department: "Kreatif" }],
  ["b", { name: "Contoh Bayu", department: "Produksi" }],
  ["c", { name: "Contoh Citra", department: "Operasional" }],
  ["d", { name: "Contoh Dodi", department: "Teknologi" }],
]);
const seat = (employeeId: string, text: string): MwTripSeat => ({ tripId: train.id, employeeId, seat: text, vehicle: "" });
const seats = [
  seat("me", "Gerbong EKS-4 · Kursi 2C"), seat("a", "Gerbong EKS-4 · Kursi 2D"), seat("b", "Gerbong EKS-4 · Kursi 1A"),
  seat("c", "Gerbong EKS-3 · Kursi 1B"), seat("d", "Bebas"),
];
/* The sample train is Ekonomi; Detail kursi is tried on an eksekutif one. */
const trains = sampleTrips.map(trip => (trip.kind === "kereta" ? { ...trip, detail: "KA (contoh)" } : trip));
const mount = (withSeats: boolean, ticket?: string) => render(<TravelScreen initial="berangkat" labels={{ berangkat: "Berangkat", pulang: "Pulang" }}
  steps={{ berangkat: travelSteps(sampleTrips, seats.filter(item => item.employeeId === "me"), "berangkat", null), pulang: [] }}
  coordinators={{}} changed={{}} migrated seatMaps={withSeats ? seatMapsOf(trains, seats, "me", people, {}, ticket ? { [train.id]: { me: ticket } } : {}) : undefined} />);

describe("Perjalanan: Detail kursi", () => {
  it("no button without a seat map", () => {
    mount(false);
    expect(screen.getByText("EKS-4")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Detail kursi" })).toBeNull();
  });

  it("opens on my coach with Kamu, the seatmate, the aisle and empty seats", () => {
    mount(true);
    fireEvent.click(screen.getByRole("button", { name: "Detail kursi" }));
    const dialog = screen.getByRole("dialog", { name: "Detail kursi" });
    expect(within(dialog).getByText("Kursimu: Gerbong EKS-4 · Kursi 2C")).toBeTruthy();
    expect(within(dialog).getByText("Teman sebangku: Contoh Asa")).toBeTruthy();
    // Two coaches: a switcher, on my own.
    expect(within(dialog).getByRole("radio", { name: "EKS-4" }).getAttribute("aria-checked")).toBe("true");
    const table = within(dialog).getByRole("table", { name: "Gerbong EKS-4" });
    expect(within(table).getAllByRole("columnheader").map(cell => cell.textContent)).toEqual(["A", "B", "Lorong", "C", "D"]);
    expect(within(table).getAllByRole("rowheader")).toHaveLength(13);
    expect(within(table).getByRole("rowheader", { name: "Baris 2" })).toBeTruthy();
    expect(within(table).getByRole("button", { name: "2C, Kamu" })).toBeTruthy();
    expect(within(table).getByRole("button", { name: "2D, Contoh Asa, Teman sebangku" })).toBeTruthy();
    expect(within(table).getByRole("button", { name: "1A, Contoh Bayu" })).toBeTruthy();
    const empty = within(table).getAllByText("Kosong").map(node => node.parentElement?.textContent);
    expect(empty).toEqual(["1B, Kosong"]);
    // Every other seat is for other passengers: 50 seats, less our 3 and the empty one; 1D and 13A are no seat.
    expect(within(table).getAllByText(", Penumpang lain", { exact: false })).toHaveLength(46);
    expect(within(table).queryByText("1D")).toBeNull();
    expect(within(table).queryByText("13A")).toBeNull();
    expect(within(dialog).getByText("3 kursi rombongan WAM di baris 1 sampai 2")).toBeTruthy();
    const legend = within(dialog).getByRole("list", { name: "Keterangan" });
    expect(within(legend).getAllByRole("listitem").map(item => item.textContent)).toEqual(["Kamu", "Teman sebangku", "Rombongan WAM", "Kosong", "Penumpang lain"]);
    expect(within(table).getAllByRole("button")).toHaveLength(3);
    // Seats that cannot be read are listed under the map.
    const others = within(dialog).getByRole("region", { name: "Kursi lain" });
    expect(within(others).getByText("Contoh Dodi")).toBeTruthy();
    expect(within(others).getByText("Bebas")).toBeTruthy();
  });

  it("a tapped seat shows the name and department only; the switcher shows the other coach", () => {
    mount(true);
    fireEvent.click(screen.getByRole("button", { name: "Detail kursi" }));
    const dialog = screen.getByRole("dialog");
    const bayu = within(dialog).getByRole("button", { name: "1A, Contoh Bayu" });
    fireEvent.click(bayu);
    expect(bayu.getAttribute("aria-pressed")).toBe("true");
    expect(within(dialog).getByText("Contoh Bayu", { selector: "span:not([aria-hidden])" }).parentElement?.textContent).toBe("Contoh Bayu · Produksi");
    fireEvent.click(within(dialog).getByRole("radio", { name: "EKS-3" }));
    const table = within(dialog).getByRole("table", { name: "Gerbong EKS-3" });
    expect(within(table).getByRole("button", { name: "1B, Contoh Citra" })).toBeTruthy();
    expect(within(dialog).getByText("Ketuk kursi untuk melihat nama dan departemen.")).toBeTruthy();
  });

  it("a small note says the seat on my ticket, only when the map has another", () => {
    const note = (ticket?: string) => {
      mount(true, ticket);
      fireEvent.click(screen.getByRole("button", { name: "Detail kursi" }));
      const text = within(screen.getByRole("dialog")).queryByText(/^Di tiketmu terdaftar/)?.textContent ?? null;
      cleanup();
      return text;
    };
    expect(note()).toBeNull();
    expect(note("Gerbong EKS-4 · Kursi 2C")).toBeNull();
    expect(note("Gerbong EKS-3 · Kursi 5A")).toBe("Di tiketmu terdaftar Gerbong EKS-3 · Kursi 5A. Kursimu sudah diubah panitia, jadi duduk sesuai denah ini.");
  });
});
