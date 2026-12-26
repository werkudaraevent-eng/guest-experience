import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "./gate";

/*
 * Foto kelompok on the server against a stand-in database and storage: a member's upload is refused at 2
 * (409, before anything is signed, and again at the save), the save counts in a compare-and-set write
 * (`photo_changes = n`), a lost race is read again, only members upload, before the migration it waits
 * (503) and reads fail soft; the admin sets without counting, resets the count to 0, and removes the photo.
 */
type Call = { table: string; op: string; args: unknown[]; filters: [string, unknown][] };
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: null, error: null })) as (call: Call) => { data: unknown; error: unknown },
  removed: [] as string[][],
  kind: "jpeg" as string,
}));

function builder(table: string) {
  const call: Call = { table, op: "select", args: [], filters: [] };
  const chain: Record<string, unknown> = {};
  for (const op of ["insert", "update", "upsert", "delete"]) chain[op] = (...args: unknown[]) => { call.op = op; call.args = args; return chain; };
  chain.select = () => chain;
  for (const name of ["eq", "in"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  for (const name of ["order", "limit", "single", "maybeSingle"]) chain[name] = () => chain;
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../r2", () => ({
  isR2Configured: () => true,
  removeObjects: async (keys: string[]) => { db.removed.push(keys); },
  presignDownload: async () => "https://r2.example/view",
  presignUpload: async () => "https://r2.example/up",
  verifyUpload: async () => db.kind,
}));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "s".repeat(40) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));

const photo = await import("./kelompok-foto");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GROUP = uuid(1), ME = uuid(9), ADMIN = uuid(8);
const OLD_KEY = `main-wam/kelompok/${GROUP}/${uuid(50)}.jpg`;
const context = (group: string | null = GROUP) => ({ viewer: { id: ME, group: group ? { id: group, number: 3, name: "CARBON", coordinator: false, size: 9 } : null }, settings: {} }) as unknown as MainWamContext;

let row: { id: string; photo_key: string | null; photo_changes: number; photo_updated_at: string | null };
/** How many compare-and-set writes "lose" (another member saved in between) before one wins. */
let losses = 0;

beforeEach(() => {
  photo.clearTeamPhotoShare();
  db.calls = []; db.removed = []; db.kind = "jpeg"; losses = 0;
  row = { id: GROUP, photo_key: OLD_KEY, photo_changes: 0, photo_updated_at: "2026-12-24T01:00:00Z" };
  db.answer = call => {
    if (call.table !== "mw_groups") return { data: null, error: null };
    if (call.op === "select") return { data: row, error: null };
    if (call.op === "update") {
      const set = call.args[0] as Partial<typeof row>;
      const expected = call.filters.find(([name]) => name === "eq:photo_changes");
      if (expected && losses > 0) { losses -= 1; row = { ...row, photo_changes: row.photo_changes + 1 }; return { data: [], error: null }; }
      if (expected && expected[1] !== row.photo_changes) return { data: [], error: null };
      row = { ...row, ...set };
      return { data: [{ id: GROUP }], error: null };
    }
    return { data: null, error: null };
  };
});

async function ticket(ctx = context()) {
  const start = await photo.startTeamPhoto(ctx, { size: 1234 });
  return { key: start.key, token: start.token, size: 1234 };
}
const updates = () => db.calls.filter(call => call.table === "mw_groups" && call.op === "update");

describe("a member's upload", () => {
  it("signs a key in the kelompok's own folder", async () => {
    const start = await photo.startTeamPhoto(context(), { size: 1234 });
    expect(start.key).toMatch(new RegExp(`^main-wam/kelompok/${GROUP}/[0-9a-f-]{36}\\.jpg$`));
    expect(start.uploadUrl).toBe("https://r2.example/up");
    expect(start.token).toMatch(/^\d{10}\.[0-9a-f]{64}$/);
  });

  it("refuses to start at 2 uploads with the plain 409 message", async () => {
    row.photo_changes = 2;
    await expect(photo.startTeamPhoto(context(), { size: 1234 })).rejects.toMatchObject({ status: 409, message: "Foto kelompok sudah diganti 2 kali. Minta panitia untuk menggantinya." });
  });

  it("keeps the photo and counts it in a compare-and-set write, then removes the old file", async () => {
    const body = await ticket();
    const view = await photo.confirmTeamPhoto(context(), body);
    const [write] = updates();
    expect(write.filters).toEqual([["eq:id", GROUP], ["eq:photo_changes", 0]]);
    expect(write.args[0]).toMatchObject({ photo_key: body.key, photo_changes: 1, photo_updated_by: ME });
    expect(view).toMatchObject({ changes: 1, left: 1, ready: true });
    expect(view.url).toContain(`/kelompok/foto/${GROUP}?v=`);
    expect(db.removed).toEqual([[OLD_KEY]]);
  });

  it("refuses the save at 2 (the count moved since the start) and removes the upload", async () => {
    const body = await ticket();
    row.photo_changes = 2;
    await expect(photo.confirmTeamPhoto(context(), body)).rejects.toMatchObject({ status: 409 });
    expect(updates()).toHaveLength(0);
    expect(db.removed).toEqual([[body.key]]);
  });

  it("reads again after losing the race, and refuses once the other save used the last change", async () => {
    row.photo_changes = 1;
    const body = await ticket();
    losses = 1; // another member saves between our read and our write: 1 becomes 2
    await expect(photo.confirmTeamPhoto(context(), body)).rejects.toMatchObject({ status: 409, message: "Foto kelompok sudah diganti 2 kali. Minta panitia untuk menggantinya." });
    expect(updates()).toHaveLength(1);
    expect(row.photo_key).toBe(OLD_KEY);
  });

  it("wins on the second try when a change is still left", async () => {
    const body = await ticket();
    losses = 1; // 0 becomes 1 meanwhile; ours is then the second
    const view = await photo.confirmTeamPhoto(context(), body);
    expect(updates().map(call => call.filters.find(([name]) => name === "eq:photo_changes")?.[1])).toEqual([0, 1]);
    expect(view).toMatchObject({ changes: 2, left: 0 });
  });

  it("is only for members of a published kelompok", async () => {
    await expect(photo.startTeamPhoto(context(null), { size: 1234 })).rejects.toMatchObject({ status: 403 });
  });

  it("refuses a token for another key, and a file that is not a JPEG", async () => {
    const body = await ticket();
    await expect(photo.confirmTeamPhoto(context(), { ...body, key: `main-wam/kelompok/${GROUP}/${uuid(77)}.jpg` })).rejects.toMatchObject({ status: 403 });
    db.kind = "png";
    await expect(photo.confirmTeamPhoto(context(), body)).rejects.toMatchObject({ status: 422 });
    expect(db.removed.at(-1)).toEqual([body.key]);
  });

  it("waits before the migration: reads fail soft, writers answer 503", async () => {
    db.answer = () => ({ data: null, error: { code: "42703", message: 'column mw_groups.photo_key does not exist' } });
    expect(await photo.myTeamPhoto(GROUP)).toEqual({ url: null, changes: 0, left: 2, ready: false });
    expect(await photo.adminTeamPhotos()).toBeNull();
    await expect(photo.startTeamPhoto(context(), { size: 1234 })).rejects.toMatchObject({ status: 503 });
  });
});

describe("Admin WAM 2026", () => {
  it("sets the photo without counting", async () => {
    row.photo_changes = 2;
    const start = await photo.adminStartTeamPhoto(GROUP, { size: 999 });
    await photo.adminSetTeamPhoto(GROUP, { key: start.key, token: start.token, size: 999 }, ADMIN);
    const [write] = updates();
    expect(write.args[0]).not.toHaveProperty("photo_changes");
    expect(write.args[0]).toMatchObject({ photo_key: start.key, photo_updated_by: ADMIN });
    expect(row.photo_changes).toBe(2);
  });

  it("resets the members' count to 0, so they may start again", async () => {
    row.photo_changes = 2;
    await photo.adminResetTeamPhotoCount(GROUP);
    expect(updates()[0].args[0]).toEqual({ photo_changes: 0 });
    await expect(photo.startTeamPhoto(context(), { size: 1234 })).resolves.toMatchObject({ uploadUrl: "https://r2.example/up" });
  });

  it("removes the photo and its file, the count untouched", async () => {
    row.photo_changes = 1;
    await photo.adminRemoveTeamPhoto(GROUP, ADMIN);
    expect(updates()[0].args[0]).toMatchObject({ photo_key: null });
    expect(updates()[0].args[0]).not.toHaveProperty("photo_changes");
    expect(db.removed).toEqual([[OLD_KEY]]);
  });

  it("shows every kelompok's photo through the admin's own address", async () => {
    db.answer = call => (call.op === "select" ? { data: [row], error: null } : { data: null, error: null });
    const photos = await photo.adminTeamPhotos();
    expect(photos?.[GROUP]?.url).toContain(`/api/admin/wam2026/kelompok/${GROUP}/foto?v=`);
  });
});

describe("the photos every badge shows", () => {
  const rows = () => [{ ...row, number: 3 }, { id: uuid(2), number: 4, photo_key: null, photo_updated_at: null }];
  beforeEach(() => {
    const before = db.answer;
    db.answer = call => (call.op === "select" && call.filters.length === 0 ? { data: rows(), error: null } : before(call));
  });

  it("lists only the kelompok with a photo, by number, read once for everyone who asks within a moment", async () => {
    const [first] = await Promise.all([photo.teamPhotoUrls(), photo.teamPhotoUrls()]);
    expect(first).toEqual({ 3: `/api/wam/acara/kelompok/foto/${GROUP}?v=${Date.parse("2026-12-24T01:00:00Z")}` });
    expect(db.calls).toHaveLength(1);
  });

  it("follows a removed photo at once, and falls back to the standard pictures when the read fails", async () => {
    await photo.teamPhotoUrls();
    await photo.adminRemoveTeamPhoto(GROUP, ADMIN);
    expect(await photo.teamPhotoUrls()).toEqual({});
    photo.clearTeamPhotoShare();
    db.answer = () => ({ data: null, error: { message: "putus", code: "08000" } });
    expect(await photo.teamPhotoUrls()).toEqual({});
  });

  it("gives the TV a storage address by the kelompok's number, and none without a photo", async () => {
    expect(await photo.teamPhotoAddressOf(3)).toBe("https://r2.example/view");
    expect(await photo.teamPhotoAddressOf(4)).toBeNull();
  });
});
