import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { SeatAssignment, SeatCandidate, SeatPlan } from "@/lib/pra-wam/invitation-seating";
import { PraWamSeating, type SeatApi, type SeatSessionTab } from "./PraWamSeating";

afterEach(cleanup);

const candidates: SeatCandidate[] = [
  { id: "bagus", name: "Pak Bagus", department: "BOD", suggested: "bod" },
  { id: "ayu", name: "Ayu Lestari", department: "Sales & Marketing", suggested: "peserta" },
  { id: "budi", name: "Budi Santoso", department: "Sales & Marketing", suggested: "peserta" },
  { id: "citra", name: "Citra Dewi", department: "Sales & Marketing", suggested: "peserta" },
];
const session = { id: "s1", title: "Sales & Marketing × BOD", startsAt: "2026-12-16T03:00:00Z", endsAt: "2026-12-16T04:00:00Z", place: "Vasuki" };
const plan = (seats: SeatAssignment[] = [], extra: Partial<SeatPlan> = {}): SeatPlan => ({ migrated: true, session, candidates, seats, ...extra });
const tabs: SeatSessionTab[] = [
  { id: "s1", title: "Sales & Marketing × BOD", startsAt: session.startsAt, endsAt: session.endsAt, place: "Vasuki", status: "terbit", people: 4, seated: 0, href: "/admin/wam/denah-duduk?sesi=s1" },
  { id: "s2", title: "Accounting × BOD", startsAt: null, endsAt: null, place: "", status: "draf", people: 3, seated: 0, href: "/admin/wam/denah-duduk?sesi=s2" },
];
const fakeApi = (over: Partial<SeatApi> = {}): SeatApi => ({ save: vi.fn(async () => plan()), auto: vi.fn(async () => plan()), clear: vi.fn(async () => plan()), ...over });
const show = (initial: SeatPlan | null, api: SeatApi, extra: { inviteMigrated?: boolean; sessions?: SeatSessionTab[] } = {}) =>
  render(<PraWamSeating inviteMigrated={extra.inviteMigrated ?? true} inviteMigration="202612140001_wam_invitation.sql" seatMigration="202612150001_wam_invite_seats.sql" sessions={extra.sessions ?? tabs} initial={initial} api={api} />);
const chair = (name: RegExp) => screen.getByRole("button", { name });

describe("Admin WAM → Denah duduk", () => {
  it("lists the sessions as links with how many are seated, and draws the room with every chair a button", () => {
    show(plan(), fakeApi());
    const nav = screen.getByRole("navigation", { name: "Sesi undangan" });
    expect(within(nav).getByRole("link", { name: /Sales & Marketing × BOD/ }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: /Accounting × BOD/ }).getAttribute("href")).toBe("/admin/wam/denah-duduk?sesi=s2");
    expect(within(nav).getByText(/0 dari 3 sudah dapat kursi · belum terbit/)).toBeTruthy();
    expect(document.querySelectorAll("g[role=button]").length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText(/Ketuk sebuah kursi di denah/)).toBeTruthy();
  });

  it("seats someone in the chair that was picked, with the role they should have", async () => {
    const save = vi.fn(async () => plan([{ seatNo: 2, employeeId: "ayu", role: "peserta" }]));
    show(plan(), fakeApi({ save }));
    fireEvent.click(chair(/^Kursi 3, kosong\./));
    fireEvent.change(screen.getByLabelText("Siapa yang duduk di sini"), { target: { value: "ayu" } });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Ayu Lestari duduk di kursi 3."));
    expect(save).toHaveBeenCalledWith("s1", 2, "ayu", "peserta");
    expect(chair(/^Kursi 3, Ayu Lestari\./)).toBeTruthy();
  });

  it("gives the BOD the BOD role at once", async () => {
    const save = vi.fn(async () => plan([{ seatNo: 0, employeeId: "bagus", role: "bod" }]));
    show(plan(), fakeApi({ save }));
    fireEvent.click(chair(/^Kursi 1, kosong\./));
    fireEvent.change(screen.getByLabelText("Siapa yang duduk di sini"), { target: { value: "bagus" } });
    await waitFor(() => expect(save).toHaveBeenCalledWith("s1", 0, "bagus", "bod"));
  });

  it("sets HOD and Sekretaris on a seated person, and the chair says so", async () => {
    const save = vi.fn(async (_s: string, seatNo: number, employeeId: string | null, role) => plan([{ seatNo, employeeId: employeeId!, role }]));
    show(plan([{ seatNo: 3, employeeId: "budi", role: "peserta" }]), fakeApi({ save }));
    fireEvent.click(chair(/^Kursi 4, Budi Santoso\./));
    fireEvent.click(screen.getByRole("button", { name: "HOD" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Budi Santoso jadi HOD."));
    expect(save).toHaveBeenLastCalledWith("s1", 3, "budi", "hod");
    expect(chair(/^Kursi 4, Budi Santoso, HOD\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sekretaris" }));
    await waitFor(() => expect(save).toHaveBeenLastCalledWith("s1", 3, "budi", "sekretaris"));
  });

  it("offers a role only after someone sits in the chair", () => {
    show(plan(), fakeApi());
    fireEvent.click(chair(/^Kursi 2, kosong\./));
    expect(screen.getByText("Pilih orangnya dulu, baru perannya.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "HOD" })).toBeNull();
  });

  it("moves a person who already has a chair, keeping their role, and says where they were", async () => {
    const save = vi.fn(async () => plan([{ seatNo: 3, employeeId: "ayu", role: "hod" }]));
    show(plan([{ seatNo: 1, employeeId: "ayu", role: "hod" }]), fakeApi({ save }));
    fireEvent.click(chair(/^Kursi 4, kosong\./));
    const select = screen.getByLabelText("Siapa yang duduk di sini") as HTMLSelectElement;
    expect([...select.options].map(option => option.textContent)).toContain("Ayu Lestari · kursi 2");
    fireEvent.change(select, { target: { value: "ayu" } });
    await waitFor(() => expect(save).toHaveBeenCalledWith("s1", 3, "ayu", "hod"));
  });

  it("empties a chair", async () => {
    const save = vi.fn(async () => plan());
    show(plan([{ seatNo: 1, employeeId: "ayu", role: "peserta" }]), fakeApi({ save }));
    fireEvent.click(chair(/^Kursi 2, Ayu Lestari\./));
    fireEvent.click(screen.getByRole("button", { name: /Kosongkan kursi ini/ }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("s1", 1, null, "peserta"));
    expect(screen.getByRole("status").textContent).toBe("Kursi 2 dikosongkan.");
  });

  it("deals the chairs with Bagi otomatis, and clears only after asking again", async () => {
    const full = plan([{ seatNo: 0, employeeId: "bagus", role: "bod" }, { seatNo: 1, employeeId: "ayu", role: "peserta" }]);
    const auto = vi.fn(async () => full);
    const clear = vi.fn(async () => plan());
    show(plan(), fakeApi({ auto, clear }));
    fireEvent.click(screen.getByRole("button", { name: /Bagi otomatis/ }));
    await waitFor(() => expect(auto).toHaveBeenCalledWith("s1"));
    expect(screen.getByText("2 dari 4 sudah dapat kursi", { selector: "span" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Kosongkan semua/ }));
    expect(clear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.getByRole("button", { name: /Kosongkan semua/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Kosongkan semua/ }));
    fireEvent.click(screen.getByRole("button", { name: /Ya, kosongkan 2 kursi/ }));
    await waitFor(() => expect(clear).toHaveBeenCalledWith("s1"));
  });

  it("lists who has no chair yet, and says when everyone has one", () => {
    show(plan([{ seatNo: 0, employeeId: "bagus", role: "bod" }, { seatNo: 1, employeeId: "ayu", role: "peserta" }, { seatNo: 2, employeeId: "budi", role: "peserta" }]), fakeApi());
    expect(screen.getByText("Belum dapat kursi", { selector: "summary" }).textContent).toContain("1");
    expect(screen.getByText("Citra Dewi", { selector: "li span" })).toBeTruthy();
  });

  it("says so and keeps the plan when saving fails", async () => {
    show(plan(), fakeApi({ save: vi.fn(async () => { throw new Error("gagal"); }) }));
    fireEvent.click(chair(/^Kursi 1, kosong\./));
    fireEvent.change(screen.getByLabelText("Siapa yang duduk di sini"), { target: { value: "ayu" } });
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Terjadi kesalahan/));
    expect(chair(/^Kursi 1, kosong\./)).toBeTruthy();
  });

  it("waits for the migrations: a notice, and nothing can be seated", () => {
    show(plan([], { migrated: false }), fakeApi());
    expect(screen.getByText(/menunggu migrasi 202612150001_wam_invite_seats\.sql/)).toBeTruthy();
    expect((screen.getByRole("button", { name: /Bagi otomatis/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says there is no invitation session yet, or that invitations wait for their migration", () => {
    const { unmount } = show(null, fakeApi(), { sessions: [] });
    expect(screen.getByText(/Belum ada sesi undangan/)).toBeTruthy();
    unmount();
    show(null, fakeApi(), { inviteMigrated: false, sessions: [] });
    expect(screen.getByText(/menunggu migrasi 202612140001_wam_invitation\.sql/)).toBeTruthy();
  });

  it("marks someone seated and then taken out of the session", () => {
    show(plan([{ seatNo: 1, employeeId: "luar", role: "peserta" }], { candidates: [...candidates, { id: "luar", name: "Orang Luar", department: "Lain", suggested: "peserta", away: true }] }), fakeApi());
    fireEvent.click(chair(/^Kursi 2, Orang Luar\./));
    expect(screen.getByText("Orang Luar (tidak di sesi lagi)")).toBeTruthy();
  });
});
