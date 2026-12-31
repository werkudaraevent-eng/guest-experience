import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Admin WAM 2026 → Pemantau against a stand-in database that answers at most 1,000 rows, as the real one does: the
 * parts and the lines add up to the total of the Misi page, a long ledger is read whole, and a table that fails is named.
 */
const state = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, errors: {} as Record<string, { code: string; message: string }> }));
const seen = vi.hoisted(() => ({ actor: null as string | null, writes: [] as { table: string; op: string; values: Record<string, unknown> }[], rpc: [] as Record<string, unknown>[], notes: [] as Record<string, unknown>[] }));
const people = vi.hoisted(() => new Map<string, { fullName: string; department: string }>());

function chain(table: string) {
  const tests: ((row: Record<string, unknown>) => boolean)[] = [];
  let range: [number, number] = [0, 999];
  const query: Record<string, unknown> = {};
  for (const name of ["select", "order", "limit"]) query[name] = () => query;
  query.eq = (column: string, value: unknown) => { tests.push(row => row[column] === value); return query; };
  query.in = (column: string, values: unknown[]) => { tests.push(row => values.includes(row[column])); return query; };
  query.range = (from: number, to: number) => { range = [from, Math.min(to, from + 999)]; return query; };
  for (const op of ["update", "insert"]) query[op] = (values: Record<string, unknown>) => { seen.writes.push({ table, op, values }); return query; };
  query.then = (resolve: (value: unknown) => void) => {
    const error = state.errors[table] ?? null;
    return Promise.resolve({ data: error ? null : (state.rows[table] ?? []).filter(row => tests.every(test => test(row))).slice(range[0], range[1] + 1), error }).then(resolve);
  };
  return query;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: chain, rpc: async (_name: string, values: Record<string, unknown>) => { seen.rpc.push(values); return { data: [{ out_owner: "p1", out_row: null }], error: null }; } }) }));
vi.mock("../../config", async () => ({ ...(await vi.importActual<typeof import("../../config")>("../../config")), isSupabaseConfigured: () => true }));
vi.mock("../people", () => ({ mainWamAttendees: async () => ["p1", "p2", "p3", "p4"], mainWamPeople: async () => people }));
vi.mock("../read", () => ({ listGroupsReal: async () => ({ data: [{ id: "g1", name: "OPUS", members: ["p1", "p2", "p3"].map(employeeId => ({ employeeId })) }], migrated: true }) }));
vi.mock("../latihan", () => ({ readPractices: async () => ({}) }));
vi.mock("../../admin-session", () => ({ currentAdmin: async () => (seen.actor ? { kind: "person", employeeId: seen.actor, name: "Contoh" } : { kind: "super", name: "Super admin" }) }));
vi.mock("../notes", () => ({ trySendMainWamNote: async (note: Record<string, unknown>) => { seen.notes.push(note); return 1; } }));
vi.mock("../poin", () => ({ scheduleInteractionPoints: () => {} }));
vi.mock("../momen/storage", () => ({ viewAddress: async (key: string, size: string) => `signed:${size}:${key}` }));

const { decidePemantau, loadPemantau, pemantauPerson, pemantauPhotos } = await import("./pemantau");
const { pointTotals } = await import("../misi/read");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mission = (id: string, title: string, scope: string) => ({ id, title, scope, description: "", kind: "foto", points: 100, place_name: "", latitude: null, longitude: null, radius_m: null, session_id: null, credit: "panitia", review: false, opens_at: null, closes_at: null, sort: 1, active: true });
let next = 0;
const entry = (employee_id: string, kind: string, points: number, extra: Record<string, unknown> = {}) => ({ id: `e${++next}`, employee_id, kind, points, note: null, created_by: null, mission_id: null, completion_id: null, ref: null, created_at: "2027-01-06T10:00:00+07:00", ...extra });

beforeEach(() => {
  next = 0;
  Object.assign(seen, { actor: null, writes: [], rpc: [], notes: [] });
  state.errors = {};
  people.clear();
  for (const [id, fullName] of [["p1", "Contoh Satu"], ["p2", "Contoh Dua"], ["p3", "Contoh Tiga"], ["p4", "Contoh Empat"]]) people.set(id, { fullName, department: "Contoh Dept" });
  state.rows = {
    mw_missions: [mission("m1", "Contoh mandiri", "mandiri"), mission("km1", "Contoh kelompok", "kelompok")],
    mw_group_members: ["p1", "p2", "p3"].map(employee_id => ({ employee_id, group_id: "g1" })),
    mw_photos: [{ id: uuid(1), owner_id: "p1", caption: "Terima kasih", status: "tampil", instan: false, created_at: "2027-01-06T10:00:00+07:00", file_key: "besar.jpg", thumb_key: "kecil.jpg" }],
    mw_photo_comments: [{ id: uuid(2), employee_id: "p2", body: "Keren", status: "disembunyikan", created_at: "2027-01-06T11:00:00+07:00" }],
    mw_mission_completions: [
      { id: uuid(3), mission_id: "m1", employee_id: "p1", status: "disetujui", proof_key: "bukti.jpg", note: null, created_at: "2027-01-06T09:00:00+07:00" },
      { id: uuid(4), mission_id: "km1", employee_id: "p2", status: "disetujui", proof_key: "bukti.jpg", note: null, created_at: "2027-01-06T09:30:00+07:00" },
    ],
    mw_bingo_cells: [{ id: "c1", title: "Contoh kotak", points: 80 }],
    mw_bingo_submissions: [1, 2].map(n => ({ id: uuid(10 + n), cell_id: "c1", group_id: "g1", employee_id: "p3", file_key: "bns.jpg", status: "sah", created_at: `2027-01-07T20:0${n}:00+07:00` })),
    mw_gts_attempts: [{ id: "t1", session_id: "s1", level: 2, employee_id: "p1", guess_correct: true, duration_sec: 41, points: 95, created_at: "2027-01-05T09:00:00+07:00" }],
    mw_point_entries: [
      entry("p1", "misi", 60, { mission_id: "m1", completion_id: uuid(3) }), entry("p2", "misi", 100, { mission_id: "km1", completion_id: uuid(4) }),
      entry("p1", "momen", 20, { ref: uuid(1) }), entry("p1", "gratitude", 35, { ref: uuid(1) }), entry("p1", "interaksi", 12), entry("p1", "manual", -5, { note: "Koreksi", created_by: "p4" }),
    ],
  };
});

describe("loadPemantau", () => {
  it("gives everyone the total of the Misi page, split over the columns", async () => {
    const { people: rows, missing } = await loadPemantau();
    const totals = (await pointTotals()).data;
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row.total).toBe(totals.get(row.id)?.points ?? 0);
      expect(Object.values(row.parts).reduce((sum, points) => sum + points, 0)).toBe(row.total);
    }
    expect(rows.find(row => row.id === "p1")).toMatchObject({ name: "Contoh Satu", group: "OPUS", content: 2, parts: { misi: 60, momen: 20, gratitude: 35, interaksi: 12, manual: -5 } });
    expect(rows.find(row => row.id === "p4")).toMatchObject({ group: null, total: 0, content: 0, lastAt: null });
    expect(missing).toEqual([]);
  });

  it("lists all content, newest first, with what each piece earned", async () => {
    const { content } = await loadPemantau();
    expect(content.map(row => row.key)).toEqual([`bns:${uuid(12)}`, `bns:${uuid(11)}`, `komentar:${uuid(2)}`, `foto:${uuid(1)}`, `misi:${uuid(4)}`, `misi:${uuid(3)}`]);
    const of = (key: string) => content.find(row => row.key === key);
    expect(of(`foto:${uuid(1)}`)).toMatchObject({ person: "Contoh Satu", points: 55, bonus: 35, state: "tampil" });
    expect(of(`komentar:${uuid(2)}`)).toMatchObject({ points: null, state: "disembunyikan" });
    expect(of(`misi:${uuid(4)}`)).toMatchObject({ team: true, points: 100, title: "Contoh kelompok" });
    // The same square approved twice counts once, for the first.
    expect([of(`bns:${uuid(11)}`)?.points, of(`bns:${uuid(12)}`)?.points]).toEqual([80, 0]);
  });

  it("reads a ledger of more than 1,000 entries whole", async () => {
    state.rows.mw_point_entries = Array.from({ length: 2300 }, () => entry("p1", "momen", 1));
    expect((await loadPemantau()).people.find(row => row.id === "p1")?.total).toBe(2300);
    expect(await pemantauPerson("p1")).toMatchObject({ total: 2300 });
  });

  it("names a table of content that cannot be read, and fails when the points cannot", async () => {
    state.errors.mw_photo_comments = { code: "57014", message: "timeout" };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await loadPemantau()).missing).toEqual(["Komentar"]);
    state.errors.mw_point_entries = { code: "57014", message: "timeout" };
    await expect(loadPemantau()).rejects.toThrow();
    quiet.mockRestore();
  });
});

describe("pemantauPerson", () => {
  it("adds up, line by line, to the total of the table", async () => {
    const rows = (await loadPemantau()).people;
    for (const id of ["p1", "p2", "p3", "p4"]) {
      const { lines, total } = await pemantauPerson(id);
      expect(lines.reduce((sum, line) => sum + line.points, 0)).toBe(total);
      expect(total).toBe(rows.find(row => row.id === id)?.total);
    }
  });

  it("says where each point came from, and keeps the train games apart", async () => {
    const { lines, games } = await pemantauPerson("p1");
    expect(lines.map(line => [line.source, line.detail, line.points])).toEqual(expect.arrayContaining([
      ["Misi mandiri", "Contoh mandiri", 60], ["Timeline", "Terima kasih", 20], ["Bonus syukur", "Terima kasih", 35], ["Dari panitia", "Koreksi · Contoh Empat", -5],
    ]));
    expect(lines[0]).toMatchObject({ source: "Misi kelompok", at: null });
    expect(games).toMatchObject([{ detail: "Level 2, tebakan benar, 41 detik", points: 95 }]);
  });
});

describe("decidePemantau", () => {
  const photo = { key: `foto:${uuid(1)}`, action: "sembunyikan", from: "tampil", reason: "tidak_pantas", note: "Contoh" } as const;

  it("goes through the panitia's own step for an admin with an account, and tells the uploader", async () => {
    seen.actor = "p4";
    await decidePemantau(photo);
    expect(seen.rpc).toEqual([{ p_photo: uuid(1), p_action: "sembunyikan", p_from: "tampil", p_by: "p4", p_reason: "Tidak pantas · Contoh" }]);
    expect(seen.writes).toEqual([]);
    expect(seen.notes).toHaveLength(1);
  });

  it("lets the super admin hide a photo, logged as such", async () => {
    await decidePemantau(photo);
    expect(seen.rpc).toEqual([]);
    expect(seen.writes).toMatchObject([
      { table: "mw_photos", op: "update", values: { status: "disembunyikan", hidden_by: null, hidden_reason: "Super admin · Tidak pantas · Contoh" } },
      { table: "mw_moderation_log", op: "insert", values: { photo_id: uuid(1), owner_id: "p1", action: "sembunyikan", from_status: "tampil", acted_by: null } },
    ]);
    expect(seen.notes).toMatchObject([{ to: { people: ["p1"] }, by: null }]);
  });

  it("changes nothing when someone else decided first", async () => {
    await expect(decidePemantau({ ...photo, action: "tampilkan", from: "disembunyikan" })).rejects.toMatchObject({ status: 409 });
    await expect(decidePemantau({ ...photo, key: `komentar:${uuid(2)}` })).rejects.toMatchObject({ status: 409 });
    expect(seen.notes).toEqual([]);
    expect(seen.writes.some(write => write.table === "mw_moderation_log")).toBe(false);
  });

  it("shows a hidden comment again", async () => {
    await decidePemantau({ key: `komentar:${uuid(2)}`, action: "tampilkan", from: "disembunyikan", reason: null, note: "" });
    expect(seen.writes[0]).toMatchObject({ table: "mw_photo_comments", values: { status: "tampil", hidden_by: null } });
  });
});

describe("pemantauPhotos", () => {
  it("answers the small copy when there is one, and leaves out what is unknown", async () => {
    expect(await pemantauPhotos([`foto:${uuid(1)}`, `misi:${uuid(3)}`, `foto:${uuid(99)}`, "vote:1"], "kecil")).toEqual({ [`foto:${uuid(1)}`]: "signed:kecil:kecil.jpg", [`misi:${uuid(3)}`]: "signed:kecil:bukti.jpg" });
    expect(await pemantauPhotos([`foto:${uuid(1)}`], "besar")).toEqual({ [`foto:${uuid(1)}`]: "signed:besar:besar.jpg" });
  });
});
