import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  sampleSession, sampleActivityGroups, sampleAttendance, sampleAwards, sampleGroups, sampleGuides, sampleNotifications, samplePeopleList, sampleSeats, sampleSessions,
  sampleSettings, sampleSilentQuestion, sampleTrips, sampleViewers,
} from "@/lib/main-wam/sample";
import type { MainWamSettings, MainWamViewer } from "@/lib/main-wam/types";

/*
 * Agen A's loaders: each part reads only what it may show (module on, the role takes part, the
 * kelompok published), a failing part is left out, and nothing of another person comes back
 * (a colleague's number only for the contacts the event names).
 */

const read = {
  shownSessions: vi.fn(async () => ({ data: sampleSessions, migrated: true })),
  attendanceOf: vi.fn<(filter: { employeeId?: string }) => Promise<{ data: typeof sampleAttendance; migrated: boolean }>>(async () => ({ data: sampleAttendance, migrated: true })),
  silentQuestions: vi.fn(async () => ({ data: [sampleSilentQuestion], migrated: true })),
  awardCategories: vi.fn(async () => ({ data: sampleAwards, migrated: true })),
  votedCategories: vi.fn(async () => ({ data: new Set<string>(), migrated: true })),
  listTrips: vi.fn(async () => ({ data: sampleTrips, migrated: true })),
  seatsOf: vi.fn<(id: string) => Promise<{ data: typeof sampleSeats; migrated: boolean }>>(async () => ({ data: sampleSeats, migrated: true })),
  listGroups: vi.fn(async () => ({ data: sampleGroups, migrated: true })),
  activityGroups: vi.fn<(filter: { employeeId?: string }) => Promise<{ data: typeof sampleActivityGroups; migrated: boolean }>>(async () => ({ data: sampleActivityGroups, migrated: true })),
  rundownLog: vi.fn(async () => ({ data: [], migrated: true })),
  listGuides: vi.fn(async () => ({ data: sampleGuides, migrated: true })),
  sessionById: vi.fn(async (id: string) => sampleSessions.find(session => session.id === id) ?? null),
  guideBySlug: vi.fn(async () => null),
};
vi.mock("../read", () => read);
const pinnedForMe = vi.fn(async () => sampleNotifications);
vi.mock("../notes", () => ({ pinnedForMe, myMainWamNotifications: async () => ({ items: sampleNotifications, unread: 3, migrated: true }) }));
const surveyFor = vi.fn<(...args: unknown[]) => Promise<{ formSlug: string; sessionId: string; until: string | null; minutes: number | null } | null>>(async () => null);
vi.mock("../pilihan", () => ({ choicesForHome: async () => [] }));
vi.mock("../survey", () => ({ surveyFor }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map(samplePeopleList().map(person => [person.id, person])) }));
vi.mock("../../pra-wam/mcp", () => ({ mcpAccessOf: async () => ({ granted: true, hasKey: true, lastUsedAt: null }) }));
const phoneQuery = vi.fn();
/** Everyone's seats on the train steps (Detail kursi), as mw_trip_seats rows. */
const seatRows = vi.fn((): Record<string, string>[] => []);
vi.mock("../../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => ({
      select: () => ({
        in: (_column: string, ids: string[]) => ({
          limit: async () => {
            if (table === "mw_trip_seats") return { data: seatRows().filter(row => ids.includes(row.trip_id)), error: null };
            phoneQuery(ids);
            return { data: ids.map(id => ({ id, phone: "0800-0000-0001" })), error: null };
          },
        }),
      }),
    }),
  }),
}));

/** The switch (contacts-switch.ts) is off for now; these tests cover both ways. */
const shown = vi.hoisted(() => ({ contacts: true }));
vi.mock("@/lib/main-wam/contacts-switch", () => ({ get CONTACTS_VISIBLE() { return shown.contacts; } }));

const { loadHome } = await import("./home");
const { loadAgenda, loadSession } = await import("./agenda");
const { loadRoom, loadMe, loadTravel } = await import("./saya");
const { contactsOf } = await import("./contacts");

const context = (viewer: MainWamViewer, settings: Partial<MainWamSettings> = {}) => ({ viewer, settings: sampleSettings(settings) });
const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

beforeEach(() => { vi.clearAllMocks(); });

describe("Beranda's loader", () => {
  it("peserta at 07.30: Pemaparan, no Absen button while the QR check-in is hidden (KONTRAK 41); own check-ins only", async () => {
    read.attendanceOf.mockResolvedValueOnce({ data: [], migrated: true });
    const data = await loadHome(context(sampleViewers.peserta), at("2027-01-05", "07:30"));
    expect(data.now).toMatchObject({ kind: "sesi", title: "Pemaparan departemen", status: "next", absen: false });
    expect(data.session?.title).toBe("Pemaparan departemen");
    expect(read.attendanceOf).toHaveBeenCalledWith({ employeeId: sampleViewers.peserta.id });
    expect(read.listTrips).not.toHaveBeenCalled();
  });

  it("BOD: no check-in, no Silent Meeting or voting read", async () => {
    await loadHome(context(sampleViewers.bod), at("2027-01-06", "10:00"));
    expect(read.attendanceOf).not.toHaveBeenCalled();
    expect(read.silentQuestions).not.toHaveBeenCalled();
    expect(read.awardCategories).not.toHaveBeenCalled();
  });

  it("modules off: none of their reads, and no trace on the card", async () => {
    const off = { absen: false, voting: false, silent: false, survei: false, mozaik: false, karbon: false, kuis: false, ceklis: false, misi: false, peta: false };
    const data = await loadHome(context(sampleViewers.peserta, { modules: off }), at("2027-01-05", "13:45"));
    expect(read.attendanceOf).not.toHaveBeenCalled();
    expect(read.silentQuestions).not.toHaveBeenCalled();
    expect(data.now).toMatchObject({ absen: false });
    expect(data.card?.kind).not.toBe("silent");
  });

  it("the travel day reads the trips and the person's own seats", async () => {
    pinnedForMe.mockResolvedValueOnce([]);
    const data = await loadHome(context(sampleViewers.peserta), at("2027-01-04", "05:05"));
    expect(read.seatsOf).toHaveBeenCalledWith(sampleViewers.peserta.id);
    expect(data.card).toMatchObject({ kind: "berangkat", title: "Kereta ke Malang" });
  });

  it("Survei (R7): the card is what surveyFor says (the one rule), with this person's context; a failure leaves it out", async () => {
    pinnedForMe.mockResolvedValueOnce([]);
    surveyFor.mockResolvedValueOnce({ formSlug: "survei-wam", sessionId: "s", until: "2027-01-07T12:00:00+07:00", minutes: 5 });
    const now = at("2027-01-07", "08:30");
    const data = await loadHome(context(sampleViewers.peserta), now);
    expect(surveyFor).toHaveBeenCalledWith(expect.objectContaining({ viewer: sampleViewers.peserta }), sampleSessions, now);
    expect(data.card).toMatchObject({ kind: "survei", sub: "5 menit · sampai 12.00", target: { survey: "survei-wam" } });
    pinnedForMe.mockResolvedValueOnce([]);
    surveyFor.mockResolvedValueOnce(null);
    expect((await loadHome(context(sampleViewers.peserta), now)).card).toBeNull();
    pinnedForMe.mockResolvedValueOnce([]);
    surveyFor.mockRejectedValueOnce(new Error("db"));
    expect((await loadHome(context(sampleViewers.peserta), now)).card).toBeNull();
  });

  it("sends the server's clock with the data (S6: the phone counts refreshAt from it)", async () => {
    const now = at("2027-01-05", "07:30");
    expect((await loadHome(context(sampleViewers.peserta), now)).serverNow).toBe(now.toISOString());
  });

  it("a failing part is left out; a failing rundown says so", async () => {
    read.silentQuestions.mockRejectedValueOnce(new Error("db"));
    pinnedForMe.mockRejectedValueOnce(new Error("db"));
    await expect(loadHome(context(sampleViewers.peserta), at("2027-01-05", "13:45"))).resolves.toMatchObject({ failed: false, card: null });
    read.shownSessions.mockRejectedValueOnce(new Error("db"));
    await expect(loadHome(context(sampleViewers.peserta), at("2027-01-05", "13:45"))).resolves.toMatchObject({ failed: true });
  });
});

describe("Agenda and Detail sesi", () => {
  it("a draft is not found; a published session has its panitia with a number", async () => {
    read.sessionById.mockResolvedValueOnce({ ...sampleSessions[9], status: "draf" });
    expect(await loadSession(context(sampleViewers.peserta), sampleSessions[9].id, at("2027-01-05", "10:05"))).toBeNull();
    const found = await loadSession(context(sampleViewers.peserta), sampleSessions[9].id, at("2027-01-05", "10:05"));
    expect(found?.contact).toMatchObject({ name: "Dimas", whatsapp: "https://wa.me/6280000000001" });
    expect(found?.denah).toEqual({ slug: "denah-venue" });
  });

  it("Agenda: the asked day", async () => {
    expect(await loadAgenda(context(sampleViewers.peserta), "3", at("2027-01-05", "10:05"))).toMatchObject({ day: 3, anyPublished: true });
  });
});

describe("Saya's loaders", () => {
  it("Kamar: only the contact for Bantuan kamar is read (no kelompok any more)", async () => {
    const data = await loadRoom(context(sampleViewers.peserta));
    expect(data).toEqual({ roomHelp: expect.anything() });
    expect(read.listGroups).not.toHaveBeenCalled();
    expect(read.activityGroups).not.toHaveBeenCalled();
  });

  it("Perjalanan: the person's own seats, the coordinators", async () => {
    const data = await loadTravel(context(sampleViewers.peserta));
    expect(read.seatsOf).toHaveBeenCalledWith(sampleViewers.peserta.id);
    expect(data.steps.berangkat).toHaveLength(4);
    expect(data.coordinators.berangkat).toMatchObject({ name: "Bima" });
  });

  it("Perjalanan: Detail kursi holds everyone on my train, by name and department only", async () => {
    const [trainOut] = sampleTrips.filter(trip => trip.kind === "kereta");
    const [sari, bima] = [samplePeopleList().find(person => person.name === "Sari")!, samplePeopleList().find(person => person.name === "Bima")!];
    seatRows.mockReturnValueOnce([
      { trip_id: trainOut.id, employee_id: sari.id, seat: "Gerbong 3 · Kursi 12B", vehicle: "" },
      { trip_id: trainOut.id, employee_id: bima.id, seat: "Gerbong 3 · Kursi 12C", vehicle: "" },
    ]);
    const data = await loadTravel(context(sampleViewers.peserta));
    const map = data.seatMaps[trainOut.id];
    expect(map.mine).toEqual({ coach: "3", code: "12A" });
    expect(map.mate).toEqual({ name: "Sari", department: sari.department });
    expect(map.coaches[0].rows).toHaveLength(12);
    expect(map.coaches[0].rows[11].map(cell => cell.person?.name ?? null)).toEqual([sampleViewers.peserta.name, "Sari", "Bima", null]);
    expect(JSON.stringify(map)).not.toContain(sari.id);
    // The way back: only my own seat (nobody else on the table), still a map.
    expect(data.seatMaps[sampleTrips.filter(trip => trip.kind === "kereta")[1].id].mine).toEqual({ coach: "5", code: "8C" });
  });

  it("Perjalanan: a photographer on my train (Bukan peserta) sits on the map by name", async () => {
    const [trainOut] = sampleTrips.filter(trip => trip.kind === "kereta");
    const moduleConfig = { ...sampleSettings().moduleConfig, kursiTamu: { [trainOut.id]: [{ name: "Fotografer 1", seat: "Gerbong 3 · Kursi 12B" }] } };
    expect((await loadTravel(context(sampleViewers.peserta, { moduleConfig }))).seatMaps[trainOut.id].mate).toEqual({ name: "Fotografer 1", department: "" });
  });

  it("Perjalanan: the map names the seat on my own ticket, and nobody else's", async () => {
    const [trainOut] = sampleTrips.filter(trip => trip.kind === "kereta");
    const other = samplePeopleList().find(person => person.name === "Sari")!;
    const moduleConfig = { ...sampleSettings().moduleConfig, kursiTiket: { [trainOut.id]: { [sampleViewers.peserta.id]: "Gerbong 3 · Kursi 9D", [other.id]: "Gerbong 3 · Kursi 7C" } } };
    const { seatMaps } = await loadTravel(context(sampleViewers.peserta, { moduleConfig }));
    expect(seatMaps[trainOut.id].ticket).toEqual({ coach: "3", code: "9D" });
    expect(JSON.stringify(seatMaps)).not.toContain(other.id);
    expect(seatMaps[sampleTrips.filter(trip => trip.kind === "kereta")[1].id].ticket).toBeNull();
  });

  it("Perjalanan: a Persiapan agenda is left out with module Ceklis off (as in Beranda and Agenda)", async () => {
    const prep = { ...sampleSession("kumpul"), startsAt: "2027-01-02T05:30:00+07:00", endsAt: null };
    const moved = { id: "log1", sessionId: prep.id, changes: [{ field: "startsAt" as const, from: "2027-01-02T05:45:00+07:00", to: prep.startsAt }], notified: false, recipients: 0, changedBy: null, changedAt: "2027-01-01T10:00:00+07:00" };
    const withPrep = () => { read.shownSessions.mockResolvedValueOnce({ data: [prep], migrated: true }); read.rundownLog.mockResolvedValueOnce({ data: [moved] as never[], migrated: true }); };
    withPrep();
    expect((await loadTravel(context(sampleViewers.peserta))).changed.berangkat).toBeDefined();
    withPrep();
    const off = sampleSettings().modules;
    expect((await loadTravel(context(sampleViewers.peserta, { modules: { ...off, ceklis: false } }))).changed.berangkat).toBeUndefined();
  });

  it("Akses MCP only for BOD", async () => {
    expect((await loadMe(context(sampleViewers.bod))).mcp).toBe(true);
    expect((await loadMe(context(sampleViewers.peserta))).mcp).toBe(false);
  });

  it("numbers only of the named contacts, in one query", async () => {
    const dimas = sampleViewers.panitia.id;
    const map = await contactsOf([{ id: dimas, role: "Panitia" }, { id: dimas, role: "Lain" }, { id: null, role: "x" }, { id: "not-an-id", role: "x" }]);
    expect(phoneQuery).toHaveBeenCalledTimes(1);
    expect(phoneQuery).toHaveBeenCalledWith([dimas]);
    expect([...map.values()]).toEqual([expect.objectContaining({ name: "Dimas", role: "Panitia", tel: "tel:+6280000000001" })]);
  });

  it("contacts hidden: no name or number anywhere, and nobody's number is read", async () => {
    shown.contacts = false;
    try {
      phoneQuery.mockClear();
      const me = context(sampleViewers.peserta);
      expect((await loadSession(me, sampleSessions[9].id, at("2027-01-05", "10:05")))?.contact).toBeNull();
      expect(await loadRoom(me)).toEqual({ roomHelp: null });
      expect((await loadMe(me)).help).toBeNull();
      expect(Object.values((await loadTravel(me)).coordinators).filter(Boolean)).toEqual([]);
      expect(phoneQuery).not.toHaveBeenCalled();
    } finally { shown.contacts = true; }
  });
});
