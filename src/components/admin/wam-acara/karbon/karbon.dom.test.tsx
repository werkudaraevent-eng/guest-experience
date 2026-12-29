import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { CarbonAdminData } from "@/lib/main-wam/admin/karbon";
import { mainWamAdminPath } from "@/lib/routes";
import { KarbonAdmin, KarbonSkeleton } from "./KarbonAdmin";

/* Admin WAM 2026 → Jejak karbon: the total and its parts, each leg, counts only, and empty states. */

afterEach(cleanup);

const full: CarbonAdminData = {
  moduleOn: true,
  demo: false,
  total: { kg: 2000, tonnes: 2, parts: { perjalanan: 1000, hotel: 600, makan: 400, sampah: 0 }, hotelFrom: "perkiraan" },
  basis: { people: 10, rooms: 5, nights: 3, roomNights: 15, portions: 40, trainLegs: 1, busLegs: 1 },
  bills: { listrikKwh: null, airM3: null, lpgKg: null, sampahKg: null },
  extras: [],
  trips: [
    { id: "t1", title: "Kereta berangkat", kind: "kereta", direction: "berangkat", km: 300, buses: null, passengers: 2, passengersFrom: "kursi", kg: 9.84, missingKm: false },
    { id: "t2", title: "Bus ke hotel", kind: "bus", direction: "berangkat", km: 20, buses: 2, passengers: null, passengersFrom: null, kg: 35.6, missingKm: false },
    { id: "t3", title: "Kereta pulang", kind: "kereta", direction: "pulang", km: null, buses: null, passengers: 10, passengersFrom: "semua", kg: 0, missingKm: true },
  ],
  otherSteps: 1,
  participation: { total: 3, filled: 2, byNavigator: 1, storage: "ok" },
  partial: false,
};

describe("Jejak karbon page", () => {
  it("shows the total, the three parts with their share, and the hotel as an estimate", () => {
    render(<KarbonAdmin data={full} />);
    const stats = screen.getByRole("list", { name: "Jejak karbon acara" });
    expect(stats.textContent).toContain("2.000 kg CO₂e");
    expect(stats.textContent).toContain("2 ton");
    expect(stats.textContent).toContain("50% dari total");
    expect(stats.textContent).toContain("30% dari total, perkiraan");
    expect(stats.textContent).toContain("20% dari total");
    expect(screen.getByText("5 kamar × 3 malam = 15 kamar-malam")).toBeTruthy();
    expect(screen.getByText("Aktif")).toBeTruthy();
  });

  it("lists each leg, flags a missing km, and links to where it is changed", () => {
    render(<KarbonAdmin data={full} />);
    const table = screen.getAllByRole("table")[0];
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows[1].textContent).toContain("2 (kursi terdaftar)");
    expect(rows[2].textContent).toContain("Bus");
    expect(within(rows[3]).getByText("Km belum diisi")).toBeTruthy();
    expect(rows[3].textContent).toContain("10 (semua peserta)");
    expect(screen.getByText("1 langkah belum punya km, jadi belum ikut dihitung.")).toBeTruthy();
    expect(screen.getByText("1 langkah lain (kumpul, tiba, dan lainnya) tidak dihitung.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ubah km dan bus" }).getAttribute("href")).toBe(mainWamAdminPath.travel);
    expect(screen.getByRole("link", { name: "Buka Info acara" }).getAttribute("href")).toBe(mainWamAdminPath.eventInfo);
    expect(screen.getByRole("link", { name: "Atur di Pengaturan" }).getAttribute("href")).toBe(mainWamAdminPath.settings);
    expect(screen.getByRole("link", { name: "Poin karbon di Misi" }).getAttribute("href")).toBe(mainWamAdminPath.missions);
  });

  it("lists what the panitia added, and Sampah as a part once there is some", () => {
    const { unmount } = render(<KarbonAdmin data={full} />);
    expect(screen.getByText("Belum ada catatan tambahan.")).toBeTruthy();
    unmount();
    render(<KarbonAdmin data={{ ...full, total: { ...full.total!, parts: { ...full.total!.parts, sampah: 20 } }, extras: [{ id: "a", input: { kind: "sampah", note: "Makan siang", kg: 40 } }, { id: "b", input: { kind: "perjalanan", note: "", vehicle: "mobil", km: 15, vehicles: 2, roundTrip: true } }] }} />);
    expect(screen.getByRole("list", { name: "Jejak karbon acara" }).textContent).toContain("Sampah20 kg");
    expect(screen.getByText("40 kg sampah")).toBeTruthy();
    expect(screen.getByText("2 mobil, 15 km, pulang-pergi")).toBeTruthy();
  });

  it("shows counts only for participation", () => {
    render(<KarbonAdmin data={full} />);
    expect(screen.getByText("2 dari 3 peserta")).toBeTruthy();
    expect(screen.getByText(/1 di antaranya diisi oleh Navigator WAM/)).toBeTruthy();
  });

  it("shows the factors read-only", () => {
    render(<KarbonAdmin data={full} />);
    const factors = screen.getAllByRole("table")[1];
    expect(factors.textContent).toContain("per penumpang-km");
    expect(factors.textContent).toContain("0,0164");
    expect(factors.textContent).toContain("62,7");
    expect(within(factors).queryByRole("textbox")).toBeNull();
  });

  it("has empty states when nothing can be counted yet and the module is off", () => {
    render(<KarbonAdmin data={{ ...full, moduleOn: false, total: null, basis: null, trips: [], otherSteps: 0, participation: null, partial: true }} />);
    expect(screen.getByText("Nonaktif")).toBeTruthy();
    expect(screen.getByText("Jejak karbon belum bisa dihitung")).toBeTruthy();
    expect(screen.getByText("Belum ada kereta atau bus")).toBeTruthy();
    expect(screen.getByText("Jumlah isian belum bisa dibaca")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("Sebagian data belum bisa dibaca");
  });

  it("says when the storage waits, and has a skeleton", () => {
    render(<><KarbonAdmin data={{ ...full, participation: { total: 3, filled: 0, byNavigator: 0, storage: "waiting" } }} /><KarbonSkeleton /></>);
    expect(screen.getByText(/menunggu pembaruan sistem/)).toBeTruthy();
    expect(screen.getByText("Memuat jejak karbon")).toBeTruthy();
  });
});
