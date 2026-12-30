// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Room } from "@/lib/pra-wam/appraisal";
import type { RoomFormData } from "@/lib/server/booking/form";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/components/pra-wam/api", async original => ({ ...await original<object>(), praWamRequest: send }));
import { PraWamApiError } from "@/components/pra-wam/api";
import { RoomForm } from "./RoomForm";

const room = (id: string, name: string, capacity: number, departments: string[] = []): Room =>
  ({ id, slug: name, name, kind: "utama", capacity, bookable: true, minPeople: 3, planKey: null, facilities: [], departments });
const [satu, dua, khusus, kecil] = [room("r1", "Ruang Satu", 10), room("r2", "Ruang Dua", 10), room("r3", "Ruang Khusus", 10, ["Sales"]), room("r4", "Ruang Kecil", 1)];
const people = [{ id: "me", name: "Dita", department: "GA" }, { id: "p2", name: "Sari", department: "HR" }];
// Selasa 10 Nov 2026, 09.40 WIB.
const now = "2026-11-10T02:40:00.000Z";
const data = (patch: Partial<RoomFormData> = {}): RoomFormData => ({
  running: false, now, dates: ["2026-11-10", "2026-11-11"], rooms: [satu, dua, khusus, kecil], dayBookings: [], people, groups: [], departments: ["GA"], moved: null,
  initial: { date: "2026-11-10", start: "10:00", end: "11:00", roomId: "r1", title: "Rapat", description: "", participants: ["p2"], audience: "internal", externalNote: "" }, ...patch,
});
const show = (value: RoomFormData, onSaved = vi.fn()) => { render(<RoomForm data={value} meId="me" onSaved={onSaved} frame={(form, footer) => <>{form}{footer}</>} />); return onSaved; };
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(now)); send.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("RoomForm", () => {
  it("keeps the start of a booking already running and lets only a later end be picked", async () => {
    send.mockResolvedValue({ data: null, message: "Booking diperbarui." });
    const onSaved = show(data({ editId: "b1", running: true, initial: { ...data().initial, start: "09:00", end: "10:00" } }));
    press("Ubah waktu");
    const start = screen.getByLabelText<HTMLSelectElement>("Jam mulai");
    expect(start.value).toBe("09:00");
    expect(start.disabled).toBe(true);
    expect(within(screen.getByLabelText("Durasi")).getAllByRole("option")[0].textContent).toBe("1 jam");
    press("Lanjut");
    press("Simpan perubahan");
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(send.mock.calls[0][1].json).toMatchObject({ start: "09:00", end: "10:00" });
  });

  it("offers only rooms the booker can take when the room was just taken", async () => {
    send.mockRejectedValueOnce(new PraWamApiError("Ruang Satu baru saja dipesan.", 409, undefined, { kind: "room", sameRoom: [], otherRooms: ["r2", "r3", "r4"] })).mockResolvedValue({ data: { bookings: [] }, message: "" });
    show(data({ editId: "b1" }));
    press("Simpan perubahan");
    expect(await screen.findByRole("button", { name: "Ruang Dua, jam yang sama" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ruang Khusus, jam/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ruang Kecil, jam/ })).toBeNull();
  });

  it("asks who the guest is for Eksternal before going on", () => {
    show(data());
    press("Lanjut");
    press("Eksternal");
    press("Lanjut");
    expect(screen.getByText("Isi nama tamu atau perusahaannya.")).toBeTruthy();
  });
});
