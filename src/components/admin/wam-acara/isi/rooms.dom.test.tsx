import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { AdminRoomBoard } from "@/lib/server/main-wam/admin/rooms";
import type { StayBoard } from "@/lib/server/pra-wam/stay";
import { mainWamAdminApi, mainWamAdminPath, praWamStayApi } from "@/lib/routes";
import { applyMove, applySwap, moveTargets, swapTargets } from "./rooms-moves";

const request = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
const { RoomsEditor } = await import("./RoomsEditor");
const { RoomsMovedNotice } = await import("./RoomsMovedNotice");

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); request.mockReset(); refresh.mockReset(); });

const card = (id: string, name: string, gender: string | null, facts: string[] = []) => ({ id, name, department: "Comms", gender, facts });
const board = (): StayBoard => ({
  migrated: true, publishedAt: null, unanswered: 2,
  rooms: [
    { id: "r1", name: "208", kind: "Twin bed", capacity: 2, reviewed: true, people: [card("p1", "Rani Contoh", "Perempuan"), card("p2", "Maya Contoh", "Perempuan")], blocked: [], notes: [] },
    { id: "r2", name: "209", kind: "Twin bed", capacity: 2, reviewed: false, people: [card("p3", "Arman Contoh", "Laki-laki")], blocked: [], notes: ["AC: Arman suka dingin sekali."] },
    { id: "r3", name: "210", kind: "", capacity: 3, reviewed: false, people: [], blocked: [], notes: [] },
  ],
  waiting: [card("p4", "Sari Contoh", "Perempuan", ["Tidur 22.00 sampai 24.00", "Ingin sekamar: Rani Contoh"])],
});
const details: AdminRoomBoard = {
  form: { id: "f1", name: "Kuesioner", published: false, stayDeleteOn: null }, stayReady: true, migrated: true,
  rooms: [{ id: "r1", name: "208", kind: "Twin bed", capacity: 2, floor: "Lantai 2", note: "", people: [] }],
};
const show = (stay: StayBoard | null = board(), numbersShared = false) => render(<RoomsEditor board={stay} details={details} numbersShared={numbersShared} eventEnd="2027-01-08"
  stay={{ hotel: "Hotel Contoh", checkIn: "5 Jan 14.00", checkOut: "8 Jan 12.00" }} infoHref="#info" crumbs={[]} title="Kamar" />);
const roomCard = (name: string) => screen.getByRole("listitem", { name: `Kamar ${name}` });

describe("Kamar (Admin WAM 2026)", () => {
  it("shows the rooms with their people, who waits, and what to check", () => {
    show();
    expect(screen.getByLabelText("Ringkasan kamar").textContent).toBe("2 dari 3 kamar terisi3 dari 7 kasur1 menunggu kamar2 belum mengisi bagian menginap");
    expect(within(roomCard("208")).getByText("Penuh")).toBeTruthy();
    expect(within(roomCard("209")).getByText("Sisa 1 kasur")).toBeTruthy();
    expect(within(roomCard("210")).getByText("Kosong, 3 kasur")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "1 orang belum dapat kamar" })).toBeTruthy();
    expect(screen.getByText(/Ingin sekamar: Rani Contoh/)).toBeTruthy();
    expect(within(roomCard("209")).getByText("AC: Arman suka dingin sekali.")).toBeTruthy();
    expect((within(roomCard("208")).getByLabelText("Lantai") as HTMLInputElement).value).toBe("Lantai 2");
    expect(screen.getByRole("button", { name: "Terbitkan ke peserta" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/—|!|…/);
  });

  it("keeps the numbers closed after publishing until they are shared at check-in, and takes them back", async () => {
    request.mockResolvedValue({ ok: true, message: "Nomor kamar dibagikan ke peserta." });
    const { unmount } = show();
    expect(screen.queryByRole("button", { name: "Bagikan nomor kamar" })).toBeNull();
    unmount();
    const live = { ...board(), publishedAt: "2026-12-24T16:07:00Z" };
    const closed = show(live);
    expect(screen.getByText(/Nomor kamar, lantai, dan catatan masih tertutup/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bagikan nomor kamar" }));
    const dialog = await screen.findByRole("dialog", { name: "Bagikan nomor kamar?" });
    expect(dialog.textContent).toContain("misalnya Kamar 208.");
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Bagikan" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.roomNumbers, expect.objectContaining({ method: "PUT", body: JSON.stringify({ shared: true }) })));
    closed.unmount();
    show(live, true);
    expect(screen.getByRole("button", { name: "Sembunyikan nomor kamar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Bagikan nomor kamar" })).toBeNull();
  });

  it("moves a person from the Pindah sheet, says so, and can undo it", async () => {
    request.mockResolvedValue({ ok: true, message: "Dipindahkan." });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Pilih kamar untuk Sari Contoh" }));
    const sheet = await screen.findByRole("dialog", { name: "Pilih kamar untuk Sari Contoh" });
    const picks = within(within(sheet).getByRole("list", { name: "Kamar tujuan" })).getAllByRole("button");
    expect(picks.map(pick => [pick.querySelector("strong")?.textContent, (pick as HTMLButtonElement).disabled])).toEqual([
      ["Kamar 210", false], ["Kamar 208", true], ["Kamar 209", true],
    ]);
    expect(within(sheet).getByText("Kamar laki-laki")).toBeTruthy();
    // The search finds a room by the name of someone in it.
    fireEvent.change(within(sheet).getByRole("searchbox", { name: "Cari kamar atau nama penghuni" }), { target: { value: "arman" } });
    expect(within(within(sheet).getByRole("list", { name: "Kamar tujuan" })).getAllByRole("button").map(button => button.querySelector("strong")?.textContent)).toEqual(["Kamar 209"]);
    fireEvent.change(within(sheet).getByRole("searchbox", { name: "Cari kamar atau nama penghuni" }), { target: { value: "" } });
    fireEvent.click(within(sheet).getByRole("button", { name: /Kamar 210/ }));

    await screen.findByText("Sari sekarang di Kamar 210.");
    expect(request).toHaveBeenCalledWith(praWamStayApi.place, expect.objectContaining({ method: "PUT", body: JSON.stringify({ employeeId: "p4", roomId: "r3" }) }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(roomCard("210")).getByText("Sari Contoh")).toBeTruthy();
    expect(within(roomCard("210")).getByText("Baru dipindah")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /belum dapat kamar/ })).toBeNull();
    expect(refresh).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Urungkan" }));
    await waitFor(() => expect(request).toHaveBeenLastCalledWith(praWamStayApi.place, expect.objectContaining({ body: JSON.stringify({ employeeId: "p4", roomId: null }) })));
    expect(await screen.findByRole("heading", { name: "1 orang belum dapat kamar" })).toBeTruthy();
  });

  it("swaps two people, and keeps a refused pair in the list with the reason", async () => {
    request.mockResolvedValue({ ok: true, message: "Ditukar." });
    show();
    fireEvent.click(within(roomCard("208")).getByRole("button", { name: "Tukar Maya Contoh dengan orang lain" }));
    const sheet = await screen.findByRole("dialog", { name: "Tukar Maya Contoh" });
    const arman = within(sheet).getByRole("button", { name: /Arman Contoh/ }) as HTMLButtonElement;
    expect(arman.disabled).toBe(true);
    expect(arman.textContent).toContain("Kamar 209 · tidak bisa ke Kamar 208 (perempuan)");
    fireEvent.click(within(sheet).getByRole("button", { name: /Sari Contoh/ }));
    await screen.findByText("Ditukar: Maya ke daftar menunggu, Sari ke Kamar 208.");
    expect(request).toHaveBeenCalledWith(praWamStayApi.swap, expect.objectContaining({ method: "PUT", body: JSON.stringify({ employeeId: "p2", otherId: "p4" }) }));
    expect(within(roomCard("208")).getByText("Sari Contoh")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "1 orang belum dapat kamar" })).toBeTruthy();
  });

  it("shows the server's refusal inside the open sheet", async () => {
    const { AdminApiError } = await import("@/components/admin/shared/api");
    request.mockRejectedValue(new AdminApiError("Kamar 210 sudah penuh."));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Pilih kamar untuk Sari Contoh" }));
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: /Kamar 210/ }));
    expect((await within(sheet).findByRole("alert")).textContent).toContain("Kamar 210 sudah penuh.");
    expect(within(roomCard("210")).queryByText("Sari Contoh")).toBeNull();
  });

  it("says plainly when the pairing cannot be opened, or waits for the system update", () => {
    show(null);
    expect(screen.getByText("Kamar belum bisa dibuka. Kuesioner belum ada, atau sesi admin berakhir: muat ulang halaman.")).toBeTruthy();
    cleanup();
    show({ migrated: false, publishedAt: null, rooms: [], waiting: [], unanswered: 0 });
    expect(screen.getByText("Pembagian kamar menunggu pembaruan sistem. Hubungi tim CoE.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tambah kamar" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/migrasi|\.sql|2026110/);
  });

  it("Kuesioner → Kamar only points to Admin WAM 2026 → Kamar", () => {
    render(<RoomsMovedNotice />);
    expect(screen.getByRole("link", { name: "Buka Kamar di Admin WAM 2026" }).getAttribute("href")).toBe(mainWamAdminPath.rooms);
  });
});

describe("rooms-moves", () => {
  it("offers rooms that fit first, and builds the board after a move or a swap", () => {
    const start = board();
    const sari = start.waiting[0];
    expect(moveTargets(start, sari).map(target => [target.room.name, target.ok, target.note])).toEqual([
      ["210", true, "Sisa 3 kasur"], ["208", false, "Penuh"], ["209", false, "Kamar laki-laki"],
    ]);
    const maya = start.rooms[0].people[1];
    expect(swapTargets(start, maya).map(target => [target.person.name, target.ok])).toEqual([["Sari Contoh", true], ["Arman Contoh", false]]);
    const moved = applyMove(start, "p4", "r3");
    expect(moved.rooms[2].people.map(person => person.name)).toEqual(["Sari Contoh"]);
    expect(moved.waiting).toEqual([]);
    const swapped = applySwap(start, "p2", "p4");
    expect(swapped.rooms[0].people.map(person => person.name)).toEqual(["Rani Contoh", "Sari Contoh"]);
    expect(swapped.waiting.map(person => person.name)).toEqual(["Maya Contoh"]);
    expect(swapped.rooms[0].reviewed).toBe(false);
  });
});
