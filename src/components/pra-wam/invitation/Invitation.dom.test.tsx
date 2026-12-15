import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { InvitationData } from "@/lib/pra-wam/invitation";
import type { SeatingData } from "@/lib/pra-wam/invitation-seating";
import { Invitation } from "./Invitation";

const data: InvitationData = {
  sessionId: "00000000-0000-4000-8000-000000000001", person: "Dewi Contoh", department: "Sales & Marketing", dayNo: 2, sessionNo: 1,
  startsAt: "2026-12-16T02:30:00.000Z", endsAt: "2026-12-16T04:30:00.000Z", place: "Vasuki", silhouette: null, response: null, seatsReady: true,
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

  describe("denah duduk", () => {
    // As the panitia set them: two BOD and the EO at the head, chair 4 the HOD, chair 5 the Sekretaris, chair 13 empty.
    const people = Array.from({ length: 22 }, (_, at): SeatingData["seats"][number] => at === 12 ? null : ({
      name: at === 8 ? "Dewi Contoh" : `Orang ${at + 1}`, department: at < 3 ? "Executive Office" : "Sales & Marketing",
      role: at < 2 ? "bod" : at === 2 ? "eo" : at === 3 ? "hod" : at === 4 ? "sekretaris" : "peserta",
      // Everyone has an MBTI but the person in chair 11 (a daily worker): HR has none for them.
      mbti: at === 10 ? null : ["INFP", "ESTJ", "ENFP", "ISTP"][at % 4],
      starters: at === 7 ? [{ label: "Suka dilakukan di luar kerja", lines: ["Mendaki gunung", "Fotografi"] }] : [],
    }));
    const seats: SeatingData = { sessionId: data.sessionId, total: 22, mine: 8, seats: people };
    const answered = (loadSeat: () => Promise<SeatingData>, response: InvitationData["response"] = "hadir") => {
      render(<Invitation data={{ ...data, response }} loadSeat={loadSeat} />);
      // answered people see the card; it opens straight on the invitation
      fireEvent.click(screen.getByRole("button", { name: /Undanganmu/ }));
    };

    it("offers \"Lihat Tempat Duduk Saya\" only after \"Hadir\"", async () => {
      const loadSeat = vi.fn(async () => seats);
      render(<Invitation data={data} save={async () => {}} loadSeat={loadSeat} />);
      fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
      expect(screen.queryByRole("button", { name: /Lihat Tempat Duduk Saya/ })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Berhalangan" }));
      await waitFor(() => expect(screen.getByText("Tercatat berhalangan hadir.")).toBeTruthy());
      expect(screen.queryByRole("button", { name: /Lihat Tempat Duduk Saya/ })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Ubah jawaban" }));
      fireEvent.click(screen.getByRole("button", { name: "Konfirmasi Hadir" }));
      await waitFor(() => expect(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ })).toBeTruthy());
      expect(loadSeat).not.toHaveBeenCalled();
    });

    it("opens the plan with the person's chair in words, the room drawn, and a way back", async () => {
      const loadSeat = vi.fn(async () => seats);
      answered(loadSeat);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      expect(loadSeat).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Sisi jendela, baris ke-4 dari ujung meja")).toBeTruthy();
      expect(screen.getByRole("group", { name: /Denah ruang Vasuki\. Kursi Anda: Sisi jendela, baris ke-4/ })).toBeTruthy();
      expect(screen.getByText("BOD", { selector: "li" })).toBeTruthy();
      expect(screen.getByText("EO", { selector: "li" })).toBeTruthy();
      expect(screen.getByText("Sekretaris (SEK)", { selector: "li" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Kembali ke undangan" }));
      expect(screen.getByRole("heading", { name: "Sales & Marketing × BOD" })).toBeTruthy();
      // a second look does not ask the server again
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      expect(loadSeat).toHaveBeenCalledTimes(1);
    });

    it("lights exactly one chair for the person", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      expect(document.querySelectorAll("svg g[class*=mapYou]")).toHaveLength(1);
    });

    it("sends Escape back to the invitation first, and closes only from there", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Sales & Marketing × BOD" })).toBeTruthy();
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("says so and keeps the button when the chair cannot be fetched", async () => {
      answered(async () => { throw new Error("gagal"); });
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Terjadi kesalahan/));
      expect(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ })).toBeTruthy();
      expect(screen.queryByText(/^Kursi \d+$/)).toBeNull();
    });

    it("tells the person to ask the committee when no chair was dealt to them", async () => {
      answered(async () => ({ ...seats, mine: null }));
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText(/Tanyakan ke panitia saat tiba/)).toBeTruthy());
      expect(screen.queryByText(/^Kursi \d+/)).toBeNull();
    });

    it("opens whoever sits in a chair that is tapped: name, department and conversation starters", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      // chair 8 is the person's neighbour along the table: its starters show
      fireEvent.click(screen.getByRole("button", { name: /^Kursi 8, Orang 8\./ }));
      expect(screen.getAllByText("Orang 8").length).toBeGreaterThan(0);
      expect(screen.getByText("Bahan obrolan")).toBeTruthy();
      expect(screen.getByText("Mendaki gunung, Fotografi")).toBeTruthy();
      // the BOD shows its role tag; one with no answers says so
      fireEvent.click(screen.getByRole("button", { name: /^Kursi 1, Orang 1, BOD\./ }));
      expect(screen.getByText("BOD", { selector: "p span" })).toBeTruthy();
      expect(screen.getByText("Belum ada bahan obrolan dari kuesioner.")).toBeTruthy();
      // back to their own chair
      fireEvent.click(screen.getByRole("button", { name: /kursi Anda/ }));
      expect(screen.getByText("Kursi 9")).toBeTruthy();
      expect(screen.queryByText("Bahan obrolan")).toBeNull();
    });

    it("lists who is beside and across, and a tap on a name picks that chair", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Di dekat Anda")).toBeTruthy());
      const chips = screen.getAllByRole("button").filter(button => button.getAttribute("aria-pressed") !== null && /Sebelah|Seberang/.test(button.textContent ?? ""));
      expect(chips.length).toBeGreaterThanOrEqual(2);
      const across = chips.find(chip => /Seberang/.test(chip.textContent ?? ""));
      expect(across).toBeTruthy();
      fireEvent.click(across!);
      expect(across!.getAttribute("aria-pressed")).toBe("true");
      expect(screen.queryByText("Kursi Anda", { selector: "p" })).toBeNull();
    });

    it("lets a keyboard user pick a chair with Enter", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      fireEvent.keyDown(screen.getByRole("button", { name: /^Kursi 8, Orang 8\./ }), { key: "Enter" });
      expect(screen.getByText("Mendaki gunung, Fotografi")).toBeTruthy();
    });

    it("hides the button until the panitia has seated the session", () => {
      render(<Invitation data={{ ...data, response: "hadir", seatsReady: false }} />);
      fireEvent.click(screen.getByRole("button", { name: /Undanganmu/ }));
      expect(screen.getByText("✓ Kehadiran Terkonfirmasi")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Lihat Tempat Duduk Saya/ })).toBeNull();
    });

    it("tells HOD and Sekretaris apart by role, and shows an empty chair as empty", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      fireEvent.click(screen.getByRole("button", { name: /^Kursi 4, Orang 4, HOD\./ }));
      expect(screen.getByText("HOD", { selector: "p span" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /^Kursi 5, Orang 5, Sekretaris\./ }));
      expect(screen.getByText("Sekretaris", { selector: "p span" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /^Kursi 13, kosong\./ }));
      expect(screen.getByText("Kursi kosong")).toBeTruthy();
    });

    it("lists everyone who is seated, by chair, and a tap on a name picks that chair", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      expect(screen.getByText("Peserta sesi ini")).toBeTruthy();
      expect(screen.getByText("21", { selector: "summary b" })).toBeTruthy();
      expect(screen.getByRole("button", { name: /Dewi Contoh \(Anda\)/ })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /Orang 8( MBTI [A-Z]{4})?$/ }));
      expect(screen.getByText("Mendaki gunung, Fotografi")).toBeTruthy();
    });

    it("shows the MBTI of everyone in the session's list, open from the start, and leaves it off for someone HR has none for", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      const list = screen.getByText("Peserta sesi ini").closest("details")!;
      expect(list.hasAttribute("open")).toBe(true);
      // 21 seated, one of them with no MBTI: 20 types in the list, each read out as "MBTI ...".
      expect(list.querySelectorAll("[aria-label^='MBTI ']")).toHaveLength(20);
      expect(screen.getByText("Tipe MBTI dari data HR. Yang belum ada tidak ditampilkan.")).toBeTruthy();
      // The person in chair 11 has none: no type on their row.
      const row = [...list.querySelectorAll("li")].find(item => item.textContent?.includes("Orang 11"))!;
      expect(row.querySelector("[aria-label^='MBTI ']")).toBeNull();
    });

    it("shows the MBTI on the card of a tapped chair, and says nothing about it when the table has none", async () => {
      answered(async () => seats);
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      fireEvent.click(screen.getByRole("button", { name: /Orang 8( MBTI [A-Z]{4})?$/ }));
      expect(screen.getAllByLabelText("MBTI ISTP").length).toBeGreaterThan(0);
    });

    it("keeps the seat list free of any MBTI note when nobody has one", async () => {
      answered(async () => ({ ...seats, seats: seats.seats.map(seat => (seat ? { ...seat, mbti: null } : null)) }));
      fireEvent.click(screen.getByRole("button", { name: /Lihat Tempat Duduk Saya/ }));
      await waitFor(() => expect(screen.getByText("Kursi 9")).toBeTruthy());
      expect(screen.queryByText("Tipe MBTI dari data HR. Yang belum ada tidak ditampilkan.")).toBeNull();
      expect(document.querySelector("[aria-label^='MBTI ']")).toBeNull();
    });
  });
});

