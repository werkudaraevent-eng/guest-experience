import { beforeEach, describe, expect, it, vi } from "vitest";
import { mainWamPath } from "@/lib/routes";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Answer, type Query } from "./fake-db.test-helper";

/*
 * Pilihan peserta on the server (21c): what a person sees (places left, full for me, my answer), how
 * the database's refusals read, the panitia's numbers (who picked what, who waits), Ingatkan to the
 * waiting people only, Tutup, the download, and a database before the migration. Made-up people only.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
const people = new Map([
  ["p1", { id: "p1", name: "Rani", fullName: "Rani Contoh", department: "CoE", active: true, photo: null }],
  ["p2", { id: "p2", name: "Bima", fullName: "Bima Contoh", department: " Finance ", active: true, photo: null }],
  ["p3", { id: "p3", name: "Citra", fullName: "Citra Contoh", department: "CoE", active: true, photo: null }],
  ["p4", { id: "p4", name: "Dodi", fullName: "Dodi Contoh", department: "HR", active: true, photo: null }],
  ["p9", { id: "p9", name: "Dimas", fullName: "Dimas Contoh", department: "CoE", active: true, photo: null }],
]);
vi.mock("./people", () => ({ mainWamPeople: async () => people }));
const sendNote = vi.fn(async (input: { to: { people: string[] } }) => input.to.people.length);
vi.mock("./notes", () => ({
  sendMainWamNote: (input: { to: { people: string[] } }) => sendNote(input), trySendMainWamNote: (input: { to: { people: string[] } }) => sendNote(input),
  mainWamAudience: async () => ["p1", "p9"],
}));
vi.mock("../main-wam-visibility", () => ({ mainWamHidden: async () => false }));

const server = await import("./pilihan");

const ID = "00000000-0000-4000-a000-000000000c01";
const AYAM = "00000000-0000-4000-a000-0000000000a1";
const YOGA = "00000000-0000-4000-a000-0000000000a2";
const NOW = new Date("2027-01-05T03:00:00Z"); // 10.00 WIB
const context = { viewer: { id: "p1", name: "Rani" }, settings: { migrated: true, mode: "semua" } } as unknown as MainWamContext;
const trial = { ...context, settings: { migrated: true, mode: "uji" } } as unknown as MainWamContext;

let closesAt = "2027-01-05T11:00:00Z"; // 18.00 WIB
let closedAt: string | null = null;
let reachesMe = true;
let answers: { option_id: string; employee_id: string; created_at: string }[] = [];
let rpcError: Answer["error"] & { details?: string } | null = null;
let missing: Answer["error"] | null = null;
/** The columns of 202612270001 on the choice; null = that migration has not run. */
let added: { audience: string; active: boolean; capacity: number | null } | null = null;
let members: string[] = [];
/** The columns of 202612280060: the trip a choice is for and the photo of Ayam; null = that migration has not run. */
let menu: { trip_id: string | null; image: string } | null = null;
let seats: { trip_id: string; employee_id: string }[] = [];
const menuColumns = (q: Query) => q.calls.some(call => call[0] === "select" && /trip_id|image/.test(String(call[1]))) && q.table !== "mw_trip_seats";
const newColumns = (q: Query) => q.calls.some(call => call[0] === "select" && String(call[1]).includes("capacity")) || has(q, "update") && JSON.stringify(q.calls).includes("active");
const has = (q: Query, name: string) => q.calls.some(call => call[0] === name);

function answer(q: Query): Answer {
  if (missing && (q.table === "pw_announcements" || q.table === "mw_choices")) return { error: missing };
  if (!added && newColumns(q)) return { error: { code: "42703", message: "column mw_choices_1.audience does not exist" } };
  if (!menu && menuColumns(q)) return { error: { code: "42703", message: "column mw_choices_1.trip_id does not exist" } };
  const trip = menu ? { trip_id: menu.trip_id } : {};
  const forAll = callsOf(q, "eq").some(call => call[0] === "mw_choices.audience");
  switch (q.table) {
    case "mw_group_members": return { data: members.filter(id => !callsOf(q, "eq").length || callsOf(q, "eq")[0][1] === id).map(employee_id => ({ employee_id })) };
    case "mw_trip_seats": return { data: seats.filter(seat => callsOf(q, "eq").every(call => call[0] !== "employee_id" || call[1] === seat.employee_id)) };
    case "rpc:mw_choice_edit": return rpcError ? { error: rpcError } : { data: null };
    case "pw_announcements": return { data: (forAll ? added?.audience === "peserta" && added.active : reachesMe) ? [{
      id: ID, title: "Makan malam", body: "Pilih menu.", created_at: "2027-01-05T01:00:00Z", created_by: "p9", audience_label: "Semua peserta",
      pw_notification_receipts: [{ employee_id: "p1" }], mw_choices: { mode: "satu", max_picks: 1, closes_at: closesAt, closed_at: closedAt, ...added, ...trip },
    }] : [] };
    case "mw_choices":
      if (has(q, "update")) return { data: [] };
      return { data: [{
        announcement_id: ID, mode: "satu", max_picks: 1, closes_at: closesAt, closed_at: closedAt, created_by: "p9", created_at: "2027-01-05T01:00:00Z", ...added, ...trip,
        pw_announcements: { title: "Makan malam", body: "Pilih menu.", audience_label: "Semua peserta" },
      }] };
    case "mw_choice_options": return { data: [
      { id: AYAM, announcement_id: ID, label: "Ayam", detail: "", stock: null, sort: 0, ...(menu ? { image: menu.image } : {}) },
      { id: YOGA, announcement_id: ID, label: "Yoga pagi", detail: "Kolam renang", stock: 2, sort: 1, ...(menu ? { image: "" } : {}) },
    ] };
    case "mw_choice_answers": return { data: answers.map(row => ({ announcement_id: ID, ...row })) };
    case "pw_notification_receipts": return { data: ["p1", "p2", "p3", "p4"].map(employee_id => ({ announcement_id: ID, employee_id })) };
    case "rpc:mw_choice_answer": return rpcError ? { error: rpcError } : { data: "2027-01-05T03:00:01Z" };
  }
  return { data: [] };
}

beforeEach(() => {
  newRequest(false);
  fake.answer = answer;
  closesAt = "2027-01-05T11:00:00Z"; closedAt = null; reachesMe = true; rpcError = null; missing = null; added = null; members = []; menu = null; seats = [];
  answers = [
    { option_id: YOGA, employee_id: "p2", created_at: "2027-01-05T02:00:00Z" },
    { option_id: YOGA, employee_id: "p3", created_at: "2027-01-05T02:10:00Z" },
    { option_id: AYAM, employee_id: "p1", created_at: "2027-01-05T02:20:00Z" },
  ];
  sendNote.mockClear();
});

describe("a choice as a person sees it", () => {
  it("counts places left, keeps a full option from others, and shows my answer", async () => {
    const view = (await server.choiceForMe(context, ID, NOW))!;
    expect(view).toMatchObject({ id: ID, title: "Makan malam", mode: "satu", closed: false, answeredAt: "2027-01-05T02:20:00Z", answered: 3, reached: 4 });
    expect(view.options).toEqual([
      { id: AYAM, label: "Ayam", detail: "", stock: null, taken: 1, left: null, full: false, mine: true },
      { id: YOGA, label: "Yoga pagi", detail: "Kolam renang", stock: 2, taken: 2, left: 0, full: true, mine: false },
    ]);
    // Only the announcements that reached me: the receipt is filtered on my id.
    const read = fake.queries.find(q => q.table === "pw_announcements")!;
    expect(callsOf(read, "eq")).toContainEqual(["pw_notification_receipts.employee_id", "p1"]);
  });

  it("is null when it did not reach me", async () => {
    reachesMe = false;
    expect(await server.choiceForMe(context, ID, NOW)).toBeNull();
  });

  it("says closed after its time or once the panitia closed it", async () => {
    closedAt = "2027-01-05T02:30:00Z";
    expect((await server.choiceForMe(context, ID, NOW))!.closed).toBe(true);
    closedAt = null;
    expect((await server.choiceForMe(context, ID, new Date("2027-01-05T11:00:00Z")))!.closed).toBe(true);
  });
});

describe("answering", () => {
  const rpcs = () => fake.queries.filter(q => q.table === "rpc:mw_choice_answer");

  it("saves through mw_choice_answer and answers the fresh view", async () => {
    const view = await server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW);
    expect(rpcs()).toHaveLength(1);
    expect(view.id).toBe(ID);
  });

  it("refuses before the database: closed (409), a full option (409), too many (422), not reached (404)", async () => {
    await expect(server.answerChoice(context, ID, { optionIds: [YOGA] }, NOW)).rejects.toMatchObject({ status: 409, message: "Yoga pagi sudah penuh. Pilih yang lain." });
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM, YOGA] }, NOW)).rejects.toMatchObject({ status: 422 });
    closedAt = "2027-01-05T02:30:00Z";
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 409, message: "Pilihan sudah ditutup." });
    closedAt = null; reachesMe = false;
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 404 });
    expect(rpcs()).toHaveLength(0);
  });

  it("reads the database's refusals in words", async () => {
    rpcError = { code: "P0001", message: "CHOICE_FULL", details: AYAM };
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 409, message: "Ayam baru saja penuh. Pilih yang lain." });
    rpcError = { code: "P0001", message: "CHOICE_CLOSED" };
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 409, message: "Pilihan sudah ditutup." });
    rpcError = { code: "P0001", message: "CHOICE_GONE" };
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 404, message: "Pilihan tidak ditemukan." });
    rpcError = { code: "P0001", message: "CHOICE_COUNT" };
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 422 });
    rpcError = { code: "PGRST202", message: "Could not find the function public.mw_choice_answer" };
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 503 });
  });
});

describe("Beranda's choices", () => {
  it("lists the open ones that reached me, asking the database for open ones only", async () => {
    const choices = await server.choicesForHome(context, NOW);
    expect(choices.map(choice => choice.id)).toEqual([ID]);
    const read = fake.queries.find(q => q.table === "pw_announcements")!;
    expect(callsOf(read, "is")).toContainEqual(["mw_choices.closed_at", null]);
    expect(callsOf(read, "gt")).toContainEqual(["mw_choices.closes_at", NOW.toISOString()]);
  });

  it("is empty, never an error, before the migration", async () => {
    missing = { code: "PGRST200", message: "Could not find a relationship between 'pw_announcements' and 'mw_choices' in the schema cache" };
    expect(await server.choicesForHome(context, NOW)).toEqual([]);
    expect(await server.choicesForMe(context, NOW)).toEqual({ migrated: false, choices: [] });
  });
});

describe("the panitia's result", () => {
  it("names who picked what and who has not answered", async () => {
    const result = (await server.choiceResult(context, ID, NOW))!;
    expect(result).toMatchObject({ title: "Makan malam", by: "Dimas", audience: "Semua peserta", answered: 3, reached: 4, closed: false });
    expect(result.options[1]).toMatchObject({ label: "Yoga pagi", taken: 2, left: 0, full: true, mine: false });
    expect(result.options[1].people).toEqual([{ id: "p2", name: "Bima", department: "Finance" }, { id: "p3", name: "Citra", department: "CoE" }]);
    expect(result.waiting).toEqual([{ id: "p4", name: "Dodi", department: "HR" }]);
  });

  it("is empty before the migration", async () => {
    missing = { code: "42P01", message: 'relation "public.mw_choices" does not exist' };
    expect(await server.choiceResults(context, NOW)).toEqual({ migrated: false, choices: [] });
    expect(await server.choiceResult(context, ID, NOW)).toBeNull();
  });

  it("Ingatkan writes to the waiting people only, with a link to the choice", async () => {
    expect(await server.remindChoice(context, ID, NOW)).toEqual({ count: 1 });
    expect(sendNote).toHaveBeenCalledWith(expect.objectContaining({
      kind: "pengumuman", title: "Pengingat: Makan malam", to: { people: ["p4"], label: "Belum memilih" }, link: mainWamPath.choice(ID), by: "p1",
    }));
    expect((sendNote.mock.calls[0][0] as unknown as { body: string }).body).toMatch(/^Kamu belum memilih\. Ditutup .*18\.00 WIB\.$/);
  });

  it("Ingatkan says when everyone has answered (422) or the choice is closed (409)", async () => {
    answers.push({ option_id: AYAM, employee_id: "p4", created_at: "2027-01-05T02:40:00Z" });
    await expect(server.remindChoice(context, ID, NOW)).rejects.toMatchObject({ status: 422, message: "Semua sudah memilih." });
    closedAt = "2027-01-05T02:50:00Z";
    await expect(server.remindChoice(context, ID, NOW)).rejects.toMatchObject({ status: 409 });
    expect(sendNote).not.toHaveBeenCalled();
  });

  it("Tutup sets the closing moment once, and leaves a closed one alone", async () => {
    const result = await server.closeChoice(context, ID, NOW);
    expect(result.closed).toBe(true);
    const update = fake.queries.find(q => q.table === "mw_choices" && has(q, "update"))!;
    expect(callsOf(update, "update")[0][0]).toEqual({ closed_at: NOW.toISOString() });
    expect(callsOf(update, "is")).toEqual([["closed_at", null]]);
    newRequest(false);
    closedAt = "2027-01-05T02:50:00Z";
    expect((await server.closeChoice(context, ID, NOW)).closed).toBe(true);
    expect(fake.queries.some(q => q.table === "mw_choices" && has(q, "update"))).toBe(false);
  });

  it("downloads who picked what, then who has not, as a spreadsheet-safe .csv", async () => {
    const file = await server.choiceCsv(context, ID, NOW);
    expect(file.filename).toBe("pilihan-makan-malam-2027-01-05.csv");
    const lines = file.csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(file.csv.startsWith("\uFEFF")).toBe(true);
    expect(lines).toEqual([
      '"Pilihan","Nama","Departemen","Waktu memilih (WIB)"',
      '"Ayam","Rani","CoE","2027-01-05 09.20"',
      '"Yoga pagi","Bima","Finance","2027-01-05 09.00"',
      '"Yoga pagi","Citra","CoE","2027-01-05 09.10"',
      '"Belum memilih","Dodi","HR",""',
    ]);
  });
});

describe("a choice for every peserta (202612270001)", () => {
  const sport = (over: Partial<NonNullable<typeof added>> = {}) => { added = { audience: "peserta", active: true, capacity: 4, ...over }; reachesMe = false; members = ["p1", "p2", "p3", "p4"]; };
  const updates = () => fake.queries.filter(q => q.table === "mw_choices" && has(q, "update")).map(q => callsOf(q, "update")[0][0]);

  it("is seen by a member of a kelompok without any notification, and by a penguji in mode uji only", async () => {
    sport();
    expect(await server.choiceForMe(context, ID, NOW)).toMatchObject({ id: ID, answered: 3, reached: 4, allTaken: false });
    members = ["p2"]; newRequest(false);
    expect(await server.choiceForMe(context, ID, NOW)).toBeNull();
    newRequest(false);
    expect(await server.choiceForMe(trial, ID, NOW)).toMatchObject({ id: ID });
  });

  it("is gone while switched off, also for the people an announcement reached", async () => {
    sport({ active: false });
    expect(await server.choiceForMe(context, ID, NOW)).toBeNull();
    added = { audience: "penerima", active: false, capacity: null }; reachesMe = true; newRequest(false);
    expect(await server.choiceForMe(context, ID, NOW)).toBeNull();
  });

  it("stops at the total for who has not chosen, not for who has", async () => {
    sport({ capacity: 3 });
    expect((await server.choiceForMe(context, ID, NOW))!.allTaken).toBe(false);
    answers = answers.filter(row => row.employee_id !== "p1");
    newRequest(false);
    expect((await server.choiceForMe(context, ID, NOW))!.allTaken).toBe(false);
    answers.push({ option_id: AYAM, employee_id: "p4", created_at: "2027-01-05T02:20:00Z" });
    newRequest(false);
    expect((await server.choiceForMe(context, ID, NOW))!.allTaken).toBe(true);
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 409, message: "Semua tempat sudah penuh. Kabari panitia." });
  });

  it("counts who waits from the members, whoever else tried it", async () => {
    sport(); answers.push({ option_id: AYAM, employee_id: "p9", created_at: "2027-01-05T02:20:00Z" });
    const result = (await server.choiceResult(trial, ID, NOW))!;
    expect(result).toMatchObject({ total: 4, active: true, forAll: true, testing: true, editable: true, reached: 4, answered: 4 });
    expect(result.waiting.map(person => person.id)).toEqual(["p4"]);
  });

  it("switches off and on, and sends a notification only when asked", async () => {
    sport();
    await server.deactivateChoice(context, ID, NOW);
    expect(await server.activateChoice(context, ID, false, NOW)).toMatchObject({ notified: null });
    expect(updates()).toEqual([{ active: false }, { active: true, closed_at: null }]);
    expect(sendNote).not.toHaveBeenCalled();
    expect((await server.activateChoice(context, ID, true, NOW)).notified).toBe(4);
    expect([...sendNote.mock.calls[0][0].to.people].sort()).toEqual(["p1", "p2", "p3", "p4"]);
    // Mode uji: the penguji, who are the ones that see it.
    expect((await server.activateChoice(trial, ID, true, NOW)).notified).toBe(2);
    expect(sendNote.mock.calls[1][0].to.people).toEqual(["p1", "p9"]);
  });

  it("does not switch on past its closing time, nor remind while it is off", async () => {
    sport({ active: false });
    await expect(server.remindChoice(context, ID, NOW)).rejects.toMatchObject({ status: 409, message: "Pilihan masih nonaktif. Aktifkan dulu." });
    closesAt = "2027-01-05T02:00:00Z";
    await expect(server.activateChoice(context, ID, true, NOW)).rejects.toMatchObject({ status: 422 });
    expect(updates()).toEqual([]);
  });

  it("saves the quota through mw_choice_edit and reads its refusals in words", async () => {
    sport();
    const input = { total: 4, closesAt, options: [{ id: AYAM, label: "Ayam", detail: "", stock: 2 }, { id: YOGA, label: "Yoga pagi", detail: "", stock: 2 }] };
    expect(await server.editChoice(context, ID, input, NOW)).toMatchObject({ id: ID });
    await expect(server.editChoice(context, ID, { ...input, closesAt: "2027-02-05T02:00:00Z" }, NOW)).rejects.toMatchObject({ status: 422, message: "Paling lama 14 hari dari sekarang." });
    expect(fake.queries.filter(q => q.table === "rpc:mw_choice_edit")).toHaveLength(1);
    rpcError = { code: "P0001", message: "CHOICE_LOW", details: YOGA };
    await expect(server.editChoice(context, ID, input, NOW)).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/^Yoga pagi sudah dipilih lebih banyak/) });
    rpcError = { code: "P0001", message: "CHOICE_USED", details: AYAM };
    await expect(server.editChoice(context, ID, input, NOW)).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/^Ayam sudah dipilih, jadi tidak bisa dihapus/) });
  });

  it("empties the answers", async () => {
    sport();
    await server.clearChoice(context, ID, NOW);
    expect(fake.queries.some(q => q.table === "mw_choice_answers" && has(q, "delete"))).toBe(true);
  });

  it("waits for the migration (503) and leaves the older choices as they were", async () => {
    expect(await server.choiceResult(context, ID, NOW)).toMatchObject({ editable: false, active: true, total: null, forAll: false });
    await expect(server.deactivateChoice(context, ID, NOW)).rejects.toMatchObject({ status: 503 });
    await expect(server.activateChoice(context, ID, true, NOW)).rejects.toMatchObject({ status: 503 });
    expect(sendNote).not.toHaveBeenCalled();
  });
});

describe("a menu for the people on one train (202612280060)", () => {
  const TRAIN = "00000000-0000-4000-a000-0000000000f1";
  const train = () => {
    added = { audience: "peserta", active: true, capacity: null }; reachesMe = false; members = ["p1", "p2", "p3", "p4"];
    menu = { trip_id: TRAIN, image: "/wam/makan/ayam.webp" };
    seats = [{ trip_id: TRAIN, employee_id: "p1" }, { trip_id: TRAIN, employee_id: "p2" }, { trip_id: TRAIN, employee_id: "p4" }];
  };

  it("is for who has a seat on it, with the option's photo, and not for a peserta without one", async () => {
    train();
    const view = (await server.choiceForMe(context, ID, NOW))!;
    expect(view.reached).toBe(3);
    expect(view.options.map(option => option.image)).toEqual(["/wam/makan/ayam.webp", undefined]);
    seats = seats.filter(seat => seat.employee_id !== "p1"); newRequest(false);
    expect(await server.choiceForMe(context, ID, NOW)).toBeNull();
    await expect(server.answerChoice(context, ID, { optionIds: [AYAM] }, NOW)).rejects.toMatchObject({ status: 404 });
    newRequest(false);
    expect(await server.choiceForMe(trial, ID, NOW)).toMatchObject({ id: ID });
  });

  it("waits only for, and reminds only, the people on the train", async () => {
    train();
    expect((await server.choiceResult(context, ID, NOW))!.waiting.map(person => person.id)).toEqual(["p4"]);
    await server.remindChoice(context, ID, NOW);
    expect(sendNote.mock.calls[0][0].to.people).toEqual(["p4"]);
  });

  it("leaves a choice for every peserta working before the migration", async () => {
    train(); menu = null;
    expect(await server.choiceForMe(context, ID, NOW)).toMatchObject({ id: ID, reached: 4 });
    expect(await server.choiceResult(context, ID, NOW)).toMatchObject({ editable: true, forAll: true, reached: 4 });
  });
});
