import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Admin WAM 2026 → Pemantau against a stand-in database that answers at most 1,000 rows, as the real one does: the
 * parts and the lines add up to the total of the Misi page, a long ledger is read whole, and a table that fails is named.
 */
const state = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, errors: {} as Record<string, { code: string; message: string }> }));
const seen = vi.hoisted(() => ({ actor: null as string | null, writes: [] as { table: string; op: string; values: Record<string, unknown> }[], rpc: [] as Record<string, unknown>[], notes: [] as Record<string, unknown>[], removed: [] as string[] }));
const people = vi.hoisted(() => new Map<string, { fullName: string; department: string }>());

function chain(table: string) {
  const tests: ((row: Record<string, unknown>) => boolean)[] = [];
  let range: [number, number] = [0, 999];
  const query: Record<string, unknown> = {};
  for (const name of ["select", "order", "limit"]) query[name] = () => query;
  query.maybeSingle = async () => ({ data: (state.rows[table] ?? []).find(row => tests.every(test => test(row))) ?? null, error: state.errors[table] ?? null });
  query.eq = (column: string, value: unknown) => { tests.push(row => row[column] === value); return query; };
  query.in = (column: string, values: unknown[]) => { tests.push(row => values.includes(row[column])); return query; };
  query.range = (from: number, to: number) => { range = [from, Math.min(to, from + 999)]; return query; };
  let write: { op: string; values: Record<string, unknown> } | null = null;
  query.upsert = (values: Record<string, unknown>) => { seen.writes.push({ table, op: "upsert", values }); const kept = (state.rows[table] ??= []).find(row => row.id === values.id); if (!state.errors[table]) { if (kept) Object.assign(kept, values); else state.rows[table].push({ ...values }); } return Promise.resolve({ error: state.errors[table] ?? null }); };
  for (const op of ["update", "insert", "delete"]) query[op] = (values: Record<string, unknown> = {}) => { write = { op, values }; seen.writes.push({ table, op, values }); return query; };
  query.then = (resolve: (value: unknown) => void) => {
    const error = state.errors[table] ?? null;
    if (write && !error) {
      // As the database has it: one ledger row per kind and ref.
      if (write.op === "insert" && write.values.ref && (state.rows[table] ?? []).some(row => row.kind === write!.values.kind && row.ref === write!.values.ref)) return Promise.resolve({ data: null, error: { code: "23505", message: "duplicate" } }).then(resolve);
      const all = state.rows[table] ??= [], hit = write.op === "insert" ? [write.values] : all.filter(row => tests.every(test => test(row)));
      if (write.op === "insert") all.push({ id: `baru${all.length}`, ...write.values });
      else if (write.op === "delete") state.rows[table] = all.filter(row => !hit.includes(row));
      else for (const row of hit) Object.assign(row, write.values);
      return Promise.resolve({ data: hit, error: null }).then(resolve);
    }
    return Promise.resolve({ data: error ? null : (state.rows[table] ?? []).filter(row => tests.every(test => test(row))).slice(range[0], range[1] + 1), error }).then(resolve);
  };
  return query;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: chain, rpc: async (_name: string, values: Record<string, unknown>) => { seen.rpc.push(values); return { data: [{ out_owner: "p1", out_row: null }], error: values.p_action === "hapus" ? state.errors.hapus ?? null : null }; } }) }));
vi.mock("../../config", async () => ({ ...(await vi.importActual<typeof import("../../config")>("../../config")), isSupabaseConfigured: () => true }));
vi.mock("../people", () => ({ mainWamAttendees: async () => ["p1", "p2", "p3", "p4"], mainWamPeople: async () => people }));
vi.mock("../read", () => ({ listGroupsReal: async () => ({ data: [{ id: "g1", name: "OPUS", members: ["p1", "p2", "p3"].map(employeeId => ({ employeeId })) }], migrated: true }) }));
vi.mock("../latihan", () => ({ readPractices: async () => ({}) }));
vi.mock("../../admin-session", () => ({ currentAdmin: async () => (seen.actor ? { kind: "person", employeeId: seen.actor, name: "Contoh" } : { kind: "super", name: "Super admin" }) }));
vi.mock("../notes", () => ({ trySendMainWamNote: async (note: Record<string, unknown>) => { seen.notes.push(note); return 1; } }));
vi.mock("../../r2", async importOriginal => ({ ...(await importOriginal<typeof import("../../r2")>()), isR2Configured: () => true, removeObjects: async (keys: string[]) => { seen.removed.push(...keys); } }));
vi.mock("../momen/storage", () => ({ viewAddress: async (key: string, size: string) => `signed:${size}:${key}` }));

const { decidePemantau, judgePemantau, loadPemantau, pemantauPerson, pemantauPhotos } = await import("./pemantau");
const { pointTotals } = await import("../misi/read");
const { pointHistory, withdrawPhotoPoints } = await import("../poin");
const { DOUBT_NOTE } = await import("@/lib/main-wam/poin");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mission = (id: string, title: string, scope: string) => ({ id, title, scope, description: "", kind: "foto", points: 100, place_name: "", latitude: null, longitude: null, radius_m: null, session_id: null, credit: "panitia", review: false, opens_at: null, closes_at: null, sort: 1, active: true });
let next = 0;
const entry = (employee_id: string, kind: string, points: number, extra: Record<string, unknown> = {}) => ({ id: `e${++next}`, employee_id, kind, points, note: null, created_by: null, mission_id: null, completion_id: null, ref: null, created_at: "2027-01-06T10:00:00+07:00", ...extra });

beforeEach(() => {
  next = 0;
  Object.assign(seen, { actor: null, writes: [], rpc: [], notes: [], removed: [] });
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

  it("goes through the panitia's own step for an admin with an account, without a notification", async () => {
    seen.actor = "p4";
    await decidePemantau(photo);
    expect(seen.rpc).toEqual([{ p_photo: uuid(1), p_action: "sembunyikan", p_from: "tampil", p_by: "p4", p_reason: "Tidak pantas · Contoh" }]);
    expect(seen.writes.filter(write => write.table !== "mw_point_entries")).toEqual([]);
    expect(seen.notes).toEqual([]);
  });

  it("lets the super admin hide a photo, logged as such", async () => {
    await decidePemantau(photo);
    expect(seen.rpc).toEqual([]);
    expect(seen.writes.filter(write => write.table !== "mw_point_entries")).toMatchObject([
      { table: "mw_photos", op: "update", values: { status: "disembunyikan", hidden_by: null, hidden_reason: "Super admin · Tidak pantas · Contoh" } },
      { table: "mw_moderation_log", op: "insert", values: { photo_id: uuid(1), owner_id: "p1", action: "sembunyikan", from_status: "tampil", acted_by: null } },
    ]);
    expect(seen.notes).toEqual([]);
  });

  const pointsOf = async () => {
    const { people: rows, content } = await loadPemantau();
    const person = rows.find(row => row.id === "p1")!;
    const detail = await pemantauPerson("p1");
    expect(detail.total).toBe(person.total);
    expect(detail.lines.reduce((sum, line) => sum + line.points, 0)).toBe(person.total);
    return { total: person.total, timeline: person.parts.momen, bonus: person.parts.gratitude, post: content.find(row => row.key === photo.key)?.points };
  };

  it.each([["the super admin", null], ["an admin with an account", "p4"]])("takes the post's points back while it is hidden, and gives them back after (%s)", async (_who, actor) => {
    seen.actor = actor;
    const before = await pointsOf();
    expect(before).toMatchObject({ timeline: 20, bonus: 35, post: 55 });
    await decidePemantau(photo);
    expect(await pointsOf()).toEqual({ total: before.total - 55, timeline: 0, bonus: 0, post: 0 });
    const back = state.rows.mw_point_entries.filter(row => String(row.ref).startsWith("ditarik:"));
    expect(back.map(row => [row.kind, row.points, row.created_at])).toEqual([["momen", -20, "2027-01-06T10:00:00+07:00"], ["gratitude", -35, "2027-01-06T10:00:00+07:00"]]);
    await decidePemantau({ ...photo, action: "tampilkan", from: "disembunyikan", reason: null, note: "" });
    expect(await pointsOf()).toEqual(before);
  });

  it("deletes a post that is still shown for good: hidden first, then gone with its file, and the history says so", async () => {
    Object.assign(state.rows.mw_photos[0], { file_key: "main-wam/momen/a.jpg", thumb_key: "main-wam/momen/b.jpg" });
    await decidePemantau({ ...photo, action: "hapus" });
    expect(state.rows.mw_photos).toEqual([]);
    expect(seen.removed).toEqual(["main-wam/momen/a.jpg", "main-wam/momen/b.jpg"]);
    expect(state.rows.mw_point_entries.filter(row => String(row.ref).startsWith("ditarik:")).map(row => [row.points, row.note])).toEqual([[-20, "Postingan dihapus panitia"], [-35, "Postingan dihapus panitia"]]);
    expect((await pointsOf())).toMatchObject({ timeline: 0, bonus: 0, post: undefined });
    expect((await pointHistory("p1")).rows.filter(row => row.withdrawn).map(row => [row.points, row.withdrawn])).toEqual([[-20, "dihapus"], [-35, "dihapus"]]);
    expect(state.rows.mw_moderation_log.map(row => [row.action, row.from_status])).toEqual([["sembunyikan", "tampil"], ["hapus", "disembunyikan"]]);
    expect(seen.notes).toEqual([]);
  });

  it("deletes for an admin with an account through the same two steps, and says it is hidden when the second fails", async () => {
    seen.actor = "p4";
    await decidePemantau({ ...photo, action: "hapus" });
    expect(seen.rpc.map(values => [values.p_action, values.p_from])).toEqual([["sembunyikan", "tampil"], ["hapus", "disembunyikan"]]);
    state.errors.hapus = { code: "23503", message: "restrict" };
    await expect(decidePemantau({ ...photo, action: "hapus" })).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/^Sudah disembunyikan, tetapi belum terhapus\. .*nominasi Awarding/) });
  });

  it("tells the uploader only that a photo hidden by reports is shown again", async () => {
    state.rows.mw_photos[0].status = "ditinjau";
    const { moderatePhotoBy } = await import("../panitia/moderation");
    await moderatePhotoBy("p4", uuid(1), { action: "tampilkan", from: "ditinjau", reason: null, note: "" });
    expect(seen.notes).toMatchObject([{ to: { people: ["p1"] }, body: "Fotomu tampil lagi di Momen." }]);
  });

  it("deletes a comment", async () => {
    await decidePemantau({ key: `komentar:${uuid(2)}`, action: "hapus", from: "disembunyikan", reason: null, note: "" });
    expect(state.rows.mw_photo_comments[0].status).toBe("dihapus");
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

describe("what a post is: the AI's verdict and the panitia's word", () => {
  const key = `foto:${uuid(1)}`;
  const check = (extra: Record<string, unknown> = {}) => ({ id: uuid(1), verdict: "spam", spam_score: 95, ai_score: 3, reason: "Foto yang sama.", checked_at: "2027-01-06T10:00:09+07:00", decision: null, decided_by: null, decided_at: null, ...extra });
  const post = async () => {
    const { content, people: rows } = await loadPemantau();
    const row = content.find(item => item.key === key)!, total = rows.find(item => item.id === "p1")!.total;
    const detail = await pemantauPerson("p1");
    expect(detail.total).toBe(total);
    return { points: row.points, held: row.held, check: row.check, total, details: detail.lines.map(line => line.detail) };
  };

  it("shows the verdict with its scores and reason, and how many points are held", async () => {
    state.rows.mw_post_checks = [check()];
    await withdrawPhotoPoints(uuid(1), "spam");
    expect(await post()).toMatchObject({ points: 0, held: 55, check: { verdict: "spam", spam: 95, ai: 3, reason: "Foto yang sama.", at: "2027-01-06T10:00:09+07:00" }, details: expect.arrayContaining(["Ditahan, terdeteksi spam: Terima kasih"]) });
    expect((await pointHistory("p1")).rows.filter(row => row.withdrawn).map(row => [row.points, row.withdrawn])).toEqual([[-20, "spam"], [-35, "spam"]]);
  });

  it("gives the points back exactly as they were when the panitia call it fine, and says who did", async () => {
    seen.actor = "p4";
    const before = (await post()).total;
    state.rows.mw_post_checks = [check()];
    await withdrawPhotoPoints(uuid(1), "spam");
    await judgePemantau({ key, as: "wajar" });
    const after = await post();
    expect(after).toMatchObject({ total: before, points: 55, check: { verdict: "spam", decision: { as: "wajar", by: "Contoh Empat" } } });
    expect(after.held).toBeUndefined();
  });

  it("lets the panitia hold a post the AI let pass or never saw, and change the reason", async () => {
    await judgePemantau({ key, as: "ai" });
    expect(await post()).toMatchObject({ points: 0, held: 55, check: { decision: { as: "ai", by: null } } });
    await judgePemantau({ key, as: "spam" });
    expect((await pointHistory("p1")).rows.filter(row => row.withdrawn).map(row => row.withdrawn)).toEqual(["spam", "spam"]);
  });

  it("does not pay for a spam post that was hidden and is shown again", async () => {
    await judgePemantau({ key, as: "spam" });
    await decidePemantau({ key, action: "sembunyikan", from: "tampil", reason: null, note: "" });
    state.rows.mw_photos[0].status = "disembunyikan";
    await expect(judgePemantau({ key, as: "wajar" })).rejects.toMatchObject({ status: 409 });
    await decidePemantau({ key, action: "tampilkan", from: "disembunyikan", reason: null, note: "" });
    state.rows.mw_photos[0].status = "tampil";
    expect(await post()).toMatchObject({ points: 0, held: 55 });
  });

  describe("a post the AI had doubts about", () => {
    const at = "2027-01-06T10:00:00+07:00";
    beforeEach(() => {
      state.rows.mw_point_rules = [{ id: true, momen_points: 20, momen_cooldown_min: 60, gratitude_min: 10, gratitude_max: 50, karbon_points: 30, momen_people_points: 30, momen_doubt_points: 5 }];
      state.rows.mw_post_checks = [check({ verdict: "ragu", spam_score: 60, has_face: true, bonus_points: 40 })];
      state.rows.mw_point_entries = [entry("p1", "momen", 5, { ref: uuid(1), note: DOUBT_NOTE, created_at: at })];
    });
    const kinds = () => state.rows.mw_point_entries.filter(row => row.employee_id === "p1").map(row => [row.kind, row.points, row.created_at]);

    it("shows the face and the bonus that waits, and says so in Rincian poin", async () => {
      expect(await post()).toMatchObject({ points: 5, check: { verdict: "ragu", face: true, bonus: 40 } });
      expect((await pointHistory("p1")).rows).toMatchObject([{ points: 5, doubt: true }]);
    });
    it("earns what a good post earns, with its bonus, when the panitia call it fine; twice changes nothing", async () => {
      await judgePemantau({ key, as: "wajar" });
      await judgePemantau({ key, as: "wajar" });
      expect(kinds()).toEqual([["momen", 30, at], ["gratitude", 40, "2027-01-06T03:00:00.000Z"]]);
      expect((await pointHistory("p1")).rows.some(row => row.doubt)).toBe(false);
    });
    it("earns nothing as spam, and its full points when that is taken back", async () => {
      await judgePemantau({ key, as: "spam" });
      expect(await post()).toMatchObject({ points: 0, held: 5 });
      await judgePemantau({ key, as: "wajar" });
      expect((await post()).points).toBe(70);
    });
    it("is paid too when a doubt is worth nothing, but not next to another post of that hour", async () => {
      state.rows.mw_point_entries = [];
      await judgePemantau({ key, as: "wajar" });
      expect((await post()).points).toBe(70);
      state.rows.mw_point_entries = [entry("p1", "momen", 20, { ref: uuid(50), note: "Posting Momen", created_at: "2027-01-06T10:30:00+07:00" })];
      await judgePemantau({ key, as: "wajar" });
      expect((await post()).points).toBe(40);
    });
  });

  it("changes no points before the migration, or for a photo that is gone", async () => {
    state.errors.mw_post_checks = { code: "PGRST205", message: "Could not find the table 'public.mw_post_checks'" };
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(judgePemantau({ key, as: "spam" })).rejects.toMatchObject({ status: 503 });
    quiet.mockRestore();
    expect(await post()).toMatchObject({ points: 55 });
    expect((await loadPemantau()).missing).toEqual([]);
    await expect(judgePemantau({ key: `foto:${uuid(77)}`, as: "spam" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("pemantauPhotos", () => {
  it("answers the small copy when there is one, and leaves out what is unknown", async () => {
    expect(await pemantauPhotos([`foto:${uuid(1)}`, `misi:${uuid(3)}`, `foto:${uuid(99)}`, "vote:1"], "kecil")).toEqual({ [`foto:${uuid(1)}`]: "signed:kecil:kecil.jpg", [`misi:${uuid(3)}`]: "signed:kecil:bukti.jpg" });
    expect(await pemantauPhotos([`foto:${uuid(1)}`], "besar")).toEqual({ [`foto:${uuid(1)}`]: "signed:besar:besar.jpg" });
  });
});
