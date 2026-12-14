import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { InvitationData } from "@/lib/pra-wam/invitation";
import { Invitation } from "./Invitation";

const data: InvitationData = {
  sessionId: "00000000-0000-4000-8000-000000000001", person: "Dewi Contoh", department: "Sales & Marketing", dayNo: 2, sessionNo: 1,
  startsAt: "2026-12-16T02:30:00.000Z", endsAt: "2026-12-16T04:30:00.000Z", place: "Vasuki", silhouette: null, response: null,
};

beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

describe("Undangan ITAMxBOD", () => {
  it("opens full-screen on the cover for someone who has not answered, with their name", () => {
    render(<Invitation data={data} />);
    expect(screen.getByRole("dialog", { name: "Undangan ITAMxBOD 2026" })).toBeTruthy();
    expect(screen.getByText("Sebuah Undangan", { exact: false })).toBeTruthy();
    expect(screen.getAllByText("Dewi Contoh").length).toBeGreaterThan(0);
  });

  it("opens the invitation on a tap and shows the department, the day, the session, the time and the place", () => {
    render(<Invitation data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    expect(screen.getByRole("heading", { name: "Sales & Marketing × BOD" })).toBeTruthy();
    expect(screen.getByText("Rabu, 16 Desember 2026")).toBeTruthy();
    expect(screen.getByText("Sesi 1 · 09.30 – 11.30 WIB")).toBeTruthy();
    expect(screen.getByText("Vasuki")).toBeTruthy();
  });

  it("saves the answer, then offers the calendar and says check-in is by face on the tablet", async () => {
    const save = vi.fn(async () => {});
    render(<Invitation data={data} save={save} calendarHref="/kalender.ics" />);
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    fireEvent.click(screen.getByRole("button", { name: "Konfirmasi Hadir" }));
    await waitFor(() => expect(screen.getByText("✓ Kehadiran Terkonfirmasi")).toBeTruthy());
    expect(save).toHaveBeenCalledWith("hadir");
    expect(screen.getByRole("link", { name: /Simpan Kalender/ }).getAttribute("href")).toBe("/kalender.ics");
    expect(screen.getByText("Saat tiba, absen pakai wajah di tablet.")).toBeTruthy();
    expect(screen.queryByText(/QR/)).toBeNull();
  });

  it("says so when saving fails and keeps the two buttons", async () => {
    const save = vi.fn(async () => { throw new Error("gagal"); });
    render(<Invitation data={data} save={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    fireEvent.click(screen.getByRole("button", { name: "Berhalangan" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Terjadi kesalahan/));
    expect(screen.getByRole("button", { name: "Konfirmasi Hadir" })).toBeTruthy();
  });

  it("closes to a card that opens it again, and stays closed for this visit when not answered", () => {
    const { unmount } = render(<Invitation data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Tutup undangan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Belum dijawab")).toBeTruthy();
    unmount();
    render(<Invitation data={data} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Undanganmu/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("does not open by itself once answered, and the card shows the answer", () => {
    render(<Invitation data={{ ...data, response: "izin" }} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Berhalangan")).toBeTruthy();
  });
});
