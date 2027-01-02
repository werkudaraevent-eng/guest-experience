import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "./gate";

/*
 * Wahana Jatim Park 1 on the server against an in-memory database and a stand-in storage: a slot is held 45 minutes
 * and one at a time, a kelompok's slots per ride and a person's 3 rides are kept (a late claim in a race gives its
 * slot back), an expired or rejected use frees its place; a ride photo needs the rider's live slot, is kept as
 * "ditinjau" with the sender as photographer, then the AI makes it "sah", "ditolak" (the rider keeps the slot to
 * try again) or leaves it to the panitia, who make it "sah" or "ditolak" once,
 * and the kelompok's points count each "sah" ride once. Names are invented.
 */

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  removed: [] as string[][],
  kind: "jpeg" as string,
  /** Runs right after an insert into mw_wahana_slots (another member claiming at the same moment). */
  afterSlotInsert: null as null | (() => void),
  sessions: [] as Row[],
  nextId: 1,
  /** What the AI answers about a ride photo, and what it was asked. */
  ai: { ok: false } as Record<string, unknown>,
  asked: [] as Record<string, unknown>[],
}));

function builder(table: string) {
  let op: "select" | "insert" | "update" | "delete" = "select";
  let values: Row | Row[] | null = null;
  const filters: ((row: Row) => boolean)[] = [];
  let single = false;
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.insert = (v: Row | Row[]) => { op = "insert"; values = v; return chain; };
  chain.update = (v: Row) => { op = "update"; values = v; return chain; };
  chain.delete = () => { op = "delete"; return chain; };
  chain.eq = (column: string, value: unknown) => { filters.push(row => row[column] === value); return chain; };
  chain.is = (column: string, value: unknown) => { filters.push(row => (row[column] ?? null) === value); return chain; };
  chain.in = (column: string, list: unknown[]) => { filters.push(row => list.includes(row[column])); return chain; };
  chain.order = () => chain;
  chain.limit = () => chain;
  chain.maybeSingle = () => { single = true; return chain; };
  chain.then = (resolve: (value: unknown) => void) => {
    const rows = (state.tables[table] ??= []);
    const match = (row: Row) => filters.every(test => test(row));
    let data: unknown;
    if (op === "insert") {
      const added = (Array.isArray(values) ? values : [values!]).map(row => ({ id: `00000000-0000-4000-9000-${String(state.nextId++).padStart(12, "0")}`, released_at: null, ...row }));
      rows.push(...added);
      data = added.map(row => ({ id: row.id }));
      if (table === "mw_wahana_slots" && state.afterSlotInsert) { const hook = state.afterSlotInsert; state.afterSlotInsert = null; hook(); }
    } else if (op === "update") {
      const hit = rows.filter(match);
      for (const row of hit) Object.assign(row, values);
      data = hit.map(row => ({ id: row.id }));
    } else if (op === "delete") {
      state.tables[table] = rows.filter(row => !match(row));
      data = [];
    } else {
      const hit = rows.filter(match).map(row => ({ ...row }));
      data = single ? hit[0] ?? null : hit;
    }
    resolve({ data, error: null });
  };
  return chain;
}

vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../r2", () => ({
  isR2Configured: () => true,
  removeObjects: async (keys: string[]) => { state.removed.push(keys); },
  presignDownload: async (key: string) => `https://r2.example/view/${key}`,
  presignUpload: async () => "https://r2.example/up",
  verifyUpload: async () => state.kind,
}));
vi.mock("../ai/assistant", () => ({ askAssistant: async (input: Record<string, unknown>) => { state.asked.push(input); return state.ai; } }));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "s".repeat(40) }));
vi.mock("./demo", () => ({ demoOn: async () => false }));
vi.mock("./read", () => ({ shownSessions: async () => ({ data: state.sessions, migrated: true }) }));
vi.mock("./people", () => ({
  mainWamPeople: async () => new Map([
    [uuid(11), { name: "Arunika" }], [uuid(12), { name: "Bestari" }], [uuid(13), { name: "Candrika" }], [uuid(14), { name: "Daniswara" }],
  ]),
}));

function uuid(n: number) { return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`; }
const wahana = await import("./wahana");

const GROUP = uuid(1), OTHER_GROUP = uuid(2);
const ME = uuid(11), ARU = ME, BES = uuid(12), CAN = uuid(13), DAN = uuid(14);
const RIDE = uuid(101), RIDE_B = uuid(102), RIDE_C = uuid(103), RIDE_D = uuid(104), RIDE_OFF = uuid(105);
const NOW = Date.parse("2027-01-06T03:00:00Z");
const MIN = 60_000;
const iso = (at: number) => new Date(at).toISOString();

const context = (who = ME, group: string | null = GROUP, mode = "semua") =>
  ({ viewer: { id: who, group: group ? { id: group, number: 3, name: "SAMUDRA", coordinator: false, size: 4 } : null }, settings: { mode } }) as unknown as MainWamContext;

const slot = (employee: string, ride: string, claimedMinutesAgo: number, extra: Row = {}): Row => ({
  id: `00000000-0000-4000-7000-${String(state.nextId++).padStart(12, "0")}`, ride_id: ride, group_id: GROUP, employee_id: employee,
  claimed_at: iso(NOW - claimedMinutesAgo * MIN), expires_at: iso(NOW + (45 - claimedMinutesAgo) * MIN), released_at: null, ...extra,
});
const submission = (employee: string, ride: string, status: string, extra: Row = {}): Row => ({
  id: `00000000-0000-4000-6000-${String(state.nextId++).padStart(12, "0")}`, ride_id: ride, group_id: GROUP, employee_id: employee,
  photographer_id: employee, file_key: null, status, review_note: null, created_at: iso(NOW - 30 * MIN), ...extra,
});
const ride = (id: string, points: number, extra: Row = {}): Row => ({
  id, name: `Wahana ${id.slice(-3)}`, tier: "Seru", points, height_req: "Min 110 cm", photo_rule: "Foto dari luar pagar", slots_per_group: 3,
  active: true, is_reserve: false, sort: 0, image_key: null, ...extra,
});
const slots = () => state.tables.mw_wahana_slots;
const liveSlotsOf = (employee: string) => slots().filter(row => row.employee_id === employee && !row.released_at);

beforeEach(() => {
  state.sessions = []; state.removed = []; state.kind = "jpeg"; state.afterSlotInsert = null; state.nextId = 1; state.ai = { ok: false }; state.asked = [];
  state.tables = {
    mw_wahana_rides: [ride(RIDE, 220), ride(RIDE_B, 150), ride(RIDE_C, 100), ride(RIDE_D, 300, { image_key: "main-wam/game/ride/x.jpg" }), ride(RIDE_OFF, 100, { active: false })],
    mw_wahana_slots: [],
    mw_wahana_submissions: [],
    mw_group_members: [ARU, BES, CAN, DAN].map(id => ({ group_id: GROUP, employee_id: id })),
    mw_group_point_adjustments: [],
    mw_groups: [{ id: GROUP, number: 3, name: "SAMUDRA" }, { id: OTHER_GROUP, number: 4, name: "BENTALA" }],
  };
});

async function refusal(promise: Promise<unknown>): Promise<{ status: number; message: string }> {
  try { await promise; } catch (error) { return error as { status: number; message: string }; }
  throw new Error("expected a refusal");
}

describe("the hours on the Wahana screen", () => {
  const session = { title: "Team Building: The Time-Bank Race", description: "Game: Wahana Jatim Park 1", status: "terbit", startsAt: "2027-01-07T02:00:00Z", endsAt: "2027-01-07T05:30:00Z" };

  it("follow the session in the rundown, with or without a kelompok", async () => {
    state.sessions = [session];
    const hours = { gate: null, startsAt: session.startsAt, endsAt: session.endsAt };
    expect((await wahana.wahanaView(context(), NOW)).hours).toEqual(hours);
    expect((await wahana.wahanaView(context(ME, null), NOW)).hours).toEqual(hours);
  });

  it("are left out when the rundown has no Wahana session, or it was cancelled", async () => {
    expect((await wahana.wahanaView(context(), NOW)).hours).toBeNull();
    state.sessions = [{ ...session, status: "batal" }];
    expect((await wahana.wahanaView(context(), NOW)).hours).toBeNull();
  });
});

describe("slots are taken only while the session runs", () => {
  const START = NOW, END = NOW + 210 * MIN;
  beforeEach(() => { state.sessions = [{ title: "Team Building: Jatim Park Time Bank Race", description: "", status: "terbit", startsAt: iso(START), endsAt: iso(END) }]; });

  it("refuses a slot before the start and from the end on, and takes one in between", async () => {
    const early = await refusal(wahana.claimWahanaSlot(context(), RIDE, START - 1));
    expect(early).toMatchObject({ status: 409, message: "Slot baru bisa diambil setelah sesi dimulai." });
    const late = await refusal(wahana.claimWahanaSlot(context(), RIDE, END));
    expect(late).toMatchObject({ status: 409, message: "Waktu Jatim Park Time Bank Race sudah habis. Slot tidak bisa diambil lagi." });
    expect(slots()).toHaveLength(0);
    await wahana.claimWahanaSlot(context(), RIDE, END - 1);
    expect(liveSlotsOf(ME)).toHaveLength(1);
  });

  it("keeps a slot taken in time usable after the end, and does not let it change to another ride", async () => {
    await wahana.claimWahanaSlot(context(), RIDE, END - MIN);
    expect((await wahana.claimWahanaSlot(context(), RIDE, END + MIN)).rides.find(r => r.id === RIDE)).toMatchObject({ mine: true });
    await expect(wahana.startWahanaPhoto(context(), RIDE, { size: 2048 }, END + MIN)).resolves.toHaveProperty("key");
    expect((await refusal(wahana.claimWahanaSlot(context(), RIDE_B, END + MIN))).status).toBe(409);
    expect(liveSlotsOf(ME).map(row => row.ride_id)).toEqual([RIDE]);
  });

  it("leaves the slots open to the testers in mode uji, and says so to the screen", async () => {
    const view = await wahana.claimWahanaSlot(context(ME, GROUP, "uji"), RIDE, START - 60 * MIN);
    expect(view.trial).toBe(true);
    expect(liveSlotsOf(ME)).toHaveLength(1);
    expect((await wahana.wahanaView(context(), NOW)).trial).toBe(false);
  });
});

it("shows what a ride is once it is written down", async () => {
  state.tables.mw_wahana_rides[0].about = "Berputar 360 derajat.";
  const { rides } = await wahana.wahanaView(context(), NOW);
  expect(rides.find(r => r.id === RIDE)?.about).toBe("Berputar 360 derajat.");
  expect(rides.find(r => r.id === RIDE_B)).not.toHaveProperty("about");
});

describe("claiming a slot", () => {
  it("holds the slot for 45 minutes and shows it as mine", async () => {
    const view = await wahana.claimWahanaSlot(context(), RIDE, NOW);
    expect(liveSlotsOf(ME)).toHaveLength(1);
    expect(liveSlotsOf(ME)[0]).toMatchObject({ ride_id: RIDE, group_id: GROUP, expires_at: iso(NOW + 45 * MIN) });
    expect(view.rides.find(r => r.id === RIDE)).toMatchObject({ mine: true, slotsTaken: 1, slotsTotal: 3 });
  });

  it("claiming the same ride again changes nothing", async () => {
    await wahana.claimWahanaSlot(context(), RIDE, NOW);
    await wahana.claimWahanaSlot(context(), RIDE, NOW + MIN);
    expect(slots()).toHaveLength(1);
  });

  it("one slot at a time: taking another ride releases the one before", async () => {
    await wahana.claimWahanaSlot(context(), RIDE, NOW);
    const view = await wahana.claimWahanaSlot(context(), RIDE_B, NOW + MIN);
    expect(liveSlotsOf(ME).map(row => row.ride_id)).toEqual([RIDE_B]);
    expect(view.rides.find(r => r.id === RIDE)).toMatchObject({ mine: false, slotsTaken: 0 });
  });

  it("refuses when the kelompok's slots for the ride are used (live slots and sent photos)", async () => {
    slots().push(slot(BES, RIDE, 5), slot(CAN, RIDE, 3));
    state.tables.mw_wahana_submissions.push(submission(DAN, RIDE, "ditinjau"));
    const error = await refusal(wahana.claimWahanaSlot(context(), RIDE, NOW));
    expect(error.status).toBe(409);
    expect(error.message).toBe("Slot kelompok untuk wahana ini sudah penuh.");
    expect(liveSlotsOf(ME)).toHaveLength(0);
  });

  it("an expired slot and a rejected photo free their place", async () => {
    slots().push(slot(BES, RIDE, 50), slot(CAN, RIDE, 3));
    state.tables.mw_wahana_submissions.push(submission(DAN, RIDE, "ditolak"));
    const view = await wahana.claimWahanaSlot(context(), RIDE, NOW);
    expect(view.rides.find(r => r.id === RIDE)).toMatchObject({ mine: true, slotsTaken: 2 });
  });

  it("another kelompok's use does not count", async () => {
    slots().push(slot(uuid(21), RIDE, 1, { group_id: OTHER_GROUP }), slot(uuid(22), RIDE, 1, { group_id: OTHER_GROUP }), slot(uuid(23), RIDE, 1, { group_id: OTHER_GROUP }));
    const view = await wahana.claimWahanaSlot(context(), RIDE, NOW);
    expect(view.rides.find(r => r.id === RIDE)).toMatchObject({ mine: true, slotsTaken: 1 });
  });

  it("refuses a 4th ride for one person; a rejected photo does not count as ridden", async () => {
    state.tables.mw_wahana_submissions.push(submission(ME, RIDE, "sah"), submission(ME, RIDE_B, "ditinjau"), submission(ME, RIDE_C, "ditolak"));
    await wahana.claimWahanaSlot(context(), RIDE_C, NOW);
    state.tables.mw_wahana_submissions.push(submission(ME, RIDE_C, "ditinjau"));
    const error = await refusal(wahana.claimWahanaSlot(context(), RIDE_D, NOW));
    expect(error).toMatchObject({ status: 409, message: "Kamu sudah naik 3 wahana berbeda." });
  });

  it("refuses a ride whose photo of me is already sent", async () => {
    state.tables.mw_wahana_submissions.push(submission(ME, RIDE, "ditinjau"));
    expect((await refusal(wahana.claimWahanaSlot(context(), RIDE, NOW))).status).toBe(409);
  });

  it("in a race for the last slot, the later claim gives its slot back", async () => {
    slots().push(slot(BES, RIDE, 5), slot(CAN, RIDE, 3));
    // Daniswara's claim lands between my check and my count, with an earlier time.
    state.afterSlotInsert = () => slots().push(slot(DAN, RIDE, 0.5));
    const error = await refusal(wahana.claimWahanaSlot(context(), RIDE, NOW));
    expect(error).toMatchObject({ status: 409, message: "Slot kelompok untuk wahana ini sudah penuh." });
    expect(liveSlotsOf(ME)).toHaveLength(0);
    expect(liveSlotsOf(DAN)).toHaveLength(1);
    expect(slots()).toHaveLength(3);
  });

  it("only a member of a saved kelompok claims; a switched-off or unknown ride is refused", async () => {
    expect((await refusal(wahana.claimWahanaSlot(context(ME, null), RIDE, NOW))).status).toBe(403);
    expect((await refusal(wahana.claimWahanaSlot(context(ME, "sample-1"), RIDE, NOW))).status).toBe(403);
    expect((await refusal(wahana.claimWahanaSlot(context(), RIDE_OFF, NOW))).status).toBe(409);
    expect((await refusal(wahana.claimWahanaSlot(context(), uuid(999), NOW))).status).toBe(404);
  });
});

describe("sending a ride photo", () => {
  async function ticket(rider = BES, size = 5000) {
    const start = await wahana.startWahanaPhoto(context(), RIDE, { size, riderId: rider }, NOW);
    return { key: start.key, token: start.token, size, riderId: rider };
  }

  it("needs the rider's live slot on the ride", async () => {
    const error = await refusal(wahana.startWahanaPhoto(context(), RIDE, { size: 5000, riderId: BES }, NOW));
    expect(error).toMatchObject({ status: 409, message: "Slot wahana ini sudah lepas. Ambil slot lagi lalu kirim foto." });
  });

  it("keeps the photo as ditinjau (rider and photographer) and frees the rider's slot", async () => {
    slots().push(slot(BES, RIDE, 10));
    const body = await ticket();
    expect(body.key).toMatch(new RegExp(`^main-wam/wahana/${GROUP}/[0-9a-f-]{36}\\.jpg$`));
    const view = await wahana.confirmWahanaPhoto(context(), RIDE, body, NOW + MIN);
    expect(state.tables.mw_wahana_submissions).toHaveLength(1);
    expect(state.tables.mw_wahana_submissions[0]).toMatchObject({ ride_id: RIDE, group_id: GROUP, employee_id: BES, photographer_id: ME, file_key: body.key, status: "ditinjau" });
    expect(liveSlotsOf(BES)).toHaveLength(0);
    expect(view.submissions[0]).toMatchObject({ rideId: RIDE, riderName: "Bestari", status: "ditinjau" });
    // The ride still counts the rider's use: their slot is free, the kelompok's place is not.
    expect(view.rides.find(r => r.id === RIDE)?.slotsTaken).toBe(1);
  });

  const verdict = (putusan: string, skor: number, alasan: string[] = []) => ({ ok: true, text: JSON.stringify({ putusan, skor, alasan }) });

  it("is made sah at once when the AI is sure, judged by the ride's own photo rule", async () => {
    slots().push(slot(BES, RIDE, 10));
    state.ai = verdict("lolos", 93);
    const view = await wahana.confirmWahanaPhoto(context(), RIDE, await ticket(), NOW + MIN);
    expect(view.sent).toEqual({ status: "sah", note: "" });
    expect(state.tables.mw_wahana_submissions[0]).toMatchObject({ status: "sah", review_note: "Disahkan otomatis oleh AI (skor 93)." });
    expect(liveSlotsOf(BES)).toHaveLength(0);
    expect(String(state.asked[0].prompt)).toContain("Syarat foto: Foto dari luar pagar");
    expect(String(state.asked[0].prompt)).not.toContain("Bestari");
    // The score is the panitia's business, not the sender's.
    expect(view.submissions[0]).toMatchObject({ status: "sah", note: "" });
  });

  it("is refused with the reason when the AI sees it is not the ride; the rider keeps the slot and sends again", async () => {
    slots().push(slot(BES, RIDE, 10));
    state.ai = verdict("gagal", 12, ["Hanya papan nama yang terlihat."]);
    const view = await wahana.confirmWahanaPhoto(context(), RIDE, await ticket(), NOW + MIN);
    expect(view.sent).toEqual({ status: "ditolak", note: "Hanya papan nama yang terlihat." });
    expect(liveSlotsOf(BES)).toHaveLength(1);
    state.ai = verdict("lolos", 90);
    expect((await wahana.confirmWahanaPhoto(context(), RIDE, await ticket(), NOW + 2 * MIN)).sent.status).toBe("sah");
  });

  it("waits for the panitia when the AI doubts or does not answer: they read why, the sender does not", async () => {
    slots().push(slot(BES, RIDE, 10), slot(CAN, RIDE, 10));
    state.ai = verdict("ragu", 66, ["Foto terlalu gelap."]);
    const view = await wahana.confirmWahanaPhoto(context(), RIDE, await ticket(), NOW + MIN);
    expect(view.sent).toEqual({ status: "ditinjau", note: "" });
    expect(view.submissions[0].note).toBe("");
    state.ai = { ok: false };
    expect((await wahana.confirmWahanaPhoto(context(), RIDE, await ticket(CAN), NOW + MIN)).sent.status).toBe("ditinjau");
    const queue = (await wahana.wahanaControlView()).queue;
    expect(queue.map(item => item.note)).toEqual(["AI ragu: Foto terlalu gelap.", expect.stringContaining("AI ragu: ")]);
  });

  it("refuses a second photo of the same rider on the same ride", async () => {
    slots().push(slot(BES, RIDE, 10));
    await wahana.confirmWahanaPhoto(context(), RIDE, await ticket(), NOW + MIN);
    slots().push(slot(BES, RIDE, 0));
    expect((await refusal(wahana.startWahanaPhoto(context(), RIDE, { size: 5000, riderId: BES }, NOW + 2 * MIN))).status).toBe(409);
  });

  it("refuses a key outside my kelompok's folder, a token for another rider, and a file that is not a JPEG", async () => {
    slots().push(slot(BES, RIDE, 10), slot(CAN, RIDE, 10));
    const body = await ticket();
    const foreign = { ...body, key: body.key.replace(GROUP, OTHER_GROUP) };
    expect((await refusal(wahana.confirmWahanaPhoto(context(), RIDE, foreign, NOW))).status).toBe(403);
    expect((await refusal(wahana.confirmWahanaPhoto(context(), RIDE, { ...body, riderId: CAN }, NOW))).status).toBe(403);
    state.kind = "png";
    expect((await refusal(wahana.confirmWahanaPhoto(context(), RIDE, body, NOW))).status).toBe(422);
    expect(state.removed).toContainEqual([body.key]);
    expect(state.tables.mw_wahana_submissions).toHaveLength(0);
  });
});

describe("the panitia's review", () => {
  beforeEach(() => {
    state.tables.mw_wahana_submissions.push(
      submission(BES, RIDE, "ditinjau", { id: uuid(301), file_key: "main-wam/wahana/a.jpg", photographer_id: ME }),
      submission(CAN, RIDE, "ditinjau", { id: uuid(302) }),
    );
  });

  it("lists the waiting photos with their ride, kelompok, rider and photographer", async () => {
    const view = await wahana.wahanaControlView();
    expect(view.queue).toHaveLength(2);
    expect(view.queue[0]).toMatchObject({ id: uuid(301), points: 220, groupLabel: "Kelompok 3 SAMUDRA", riderName: "Bestari", photographerName: "Arunika", photoUrl: "https://r2.example/view/main-wam/wahana/a.jpg" });
    expect(view.rides.map(r => r.id)).toContain(RIDE_OFF);
  });

  it("decides once: sah, then a second decision is refused; an unknown photo is not found", async () => {
    const view = await wahana.wahanaControl({ action: "tinjau", submissionId: uuid(301), status: "sah" });
    expect(state.tables.mw_wahana_submissions.find(row => row.id === uuid(301))?.status).toBe("sah");
    expect(view.queue.map(item => item.id)).toEqual([uuid(302)]);
    expect((await refusal(wahana.wahanaControl({ action: "tinjau", submissionId: uuid(301), status: "ditolak" }))).status).toBe(409);
    expect((await refusal(wahana.wahanaControl({ action: "tinjau", submissionId: uuid(399), status: "sah" }))).status).toBe(404);
  });

  it("takes an approval back: listed as approved, then without points and waiting again, once", async () => {
    await wahana.wahanaControl({ action: "tinjau", submissionId: uuid(301), status: "sah" });
    expect((await wahana.approvedWahana()).map(item => [item.id, item.riderName, item.photoUrl])).toEqual([[uuid(301), "Bestari", "https://r2.example/view/main-wam/wahana/a.jpg"]]);
    expect((await wahana.wahanaView(context(), NOW)).points).toBe(220);
    const view = await wahana.wahanaControl({ action: "batal", submissionId: uuid(301) });
    expect(view.queue.map(item => item.id).sort()).toEqual([uuid(301), uuid(302)]);
    expect(await wahana.approvedWahana()).toEqual([]);
    expect((await wahana.wahanaView(context(), NOW)).points).toBe(0);
    expect((await refusal(wahana.wahanaControl({ action: "batal", submissionId: uuid(301) }))).status).toBe(409);
    expect((await refusal(wahana.wahanaControl({ action: "batal", submissionId: uuid(399) }))).status).toBe(404);
  });

  it("keeps a rejection's note", async () => {
    await wahana.wahanaControl({ action: "tinjau", submissionId: uuid(302), status: "ditolak", note: "Wajah tidak terlihat" });
    expect(state.tables.mw_wahana_submissions.find(row => row.id === uuid(302))).toMatchObject({ status: "ditolak", review_note: "Wajah tidak terlihat" });
  });

  it("a ride counts once per kelompok in its points, with the Wahana adjustments", async () => {
    await wahana.wahanaControl({ action: "tinjau", submissionId: uuid(301), status: "sah" });
    await wahana.wahanaControl({ action: "tinjau", submissionId: uuid(302), status: "sah" });
    state.tables.mw_group_point_adjustments.push({ group_id: GROUP, source: "wahana", points: 30 }, { group_id: GROUP, source: "misi", points: 99 });
    const view = await wahana.wahanaView(context(), NOW);
    expect(view.points).toBe(220 + 30);
    expect(view.rides.find(r => r.id === RIDE)?.groupStatus).toBe("sah");
  });

  it("switches a ride off and on", async () => {
    await wahana.wahanaControl({ action: "aktif", rideId: RIDE, active: false });
    expect(state.tables.mw_wahana_rides.find(row => row.id === RIDE)?.active).toBe(false);
    expect((await refusal(wahana.wahanaControl({ action: "aktif", rideId: uuid(999), active: true }))).status).toBe(404);
  });
});

describe("the participant's view", () => {
  it("shows the ride photo from storage when set, and none otherwise; reserve rides stay hidden", async () => {
    state.tables.mw_wahana_rides.push(ride(uuid(106), 100, { is_reserve: true }));
    const view = await wahana.wahanaView(context(), NOW);
    expect(view.rides.find(r => r.id === RIDE_D)?.imageUrl).toBe("https://r2.example/view/main-wam/game/ride/x.jpg");
    expect(view.rides.find(r => r.id === RIDE)?.imageUrl).toBeNull();
    expect(view.rides.map(r => r.id)).not.toContain(uuid(106));
    expect(view.sample).toBe(false);
    expect(view.members.map(m => m.name)).toEqual(["Arunika", "Bestari", "Candrika", "Daniswara"]);
  });
});
