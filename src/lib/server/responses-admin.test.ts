import { beforeEach, expect, it, vi } from "vitest";
import { adminRsvpEditSchema, adminRsvpSchema } from "@/lib/validation";

/*
 * "Tambah jawaban" on the server (addAdminRsvp): marked as entered by the committee, tied to a guest
 * on the invitation list when asked, a double tap returns the answer already saved, and before
 * migration 202612080001 it says which migration it waits for. A small stand-in for the database.
 */
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  source: true, rsvps: [] as Row[], invitations: [] as Row[], inserted: [] as Row[],
  conflict: null as null | "key" | "invitation",
}));

function query(table: string) {
  const filters: [string, unknown][] = [];
  let probe = "";
  let insert: Row | null = null;
  let patch: Row | null = null;
  let remove = false;
  const rows = () => (table === "rsvps" ? db.rsvps : table === "event_invitations" ? db.invitations : table === "events" ? [{ id: EVENT }] : [])
    .filter(row => filters.every(([field, value]) => row[field] === value));
  const builder = {
    select(fields: string) { probe = fields; return builder; },
    eq(field: string, value: unknown) { filters.push([field, value]); return builder; },
    limit() { return Promise.resolve(probe === "source" && !db.source ? { error: { code: "42703", message: "column rsvps.source does not exist" } } : { data: [], error: null }); },
    insert(row: Row) { insert = row; return builder; },
    update(row: Row) { patch = row; return builder; },
    delete() { remove = true; return builder; },
    async maybeSingle() {
      const [row] = rows();
      if (patch && row) Object.assign(row, patch);
      return { data: row ?? null, error: null };
    },
    then(resolve: (value: unknown) => void) {
      const found = rows();
      if (remove) db.rsvps = db.rsvps.filter(row => !found.includes(row));
      resolve({ data: found.map(row => ({ id: row.id })), error: null });
    },
    async single() {
      if (!insert) return { data: rows()[0] ?? null, error: null };
      if (db.conflict) return { data: null, error: { code: "23505", message: db.conflict === "key" ? "rsvps_event_id_idempotency_key_key" : "rsvps_one_per_invitation" } };
      const saved = { id: "aaaaaaaa-0000-4000-8000-000000000001", created_at: "2026-12-02T07:00:00Z", ...insert };
      db.inserted.push(saved); db.rsvps.push(saved);
      return { data: saved, error: null };
    },
  };
  return builder;
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/supabase/admin", () => ({ createPrivilegedClient: () => ({ from: query }) }));

const EVENT = "10f3a511-2331-4000-8000-000000000001";
const GUEST = "7a1d0000-0000-4000-8000-000000000001";
const KEY = "f0d26d64-2ab8-4d7a-80b5-328a132ea2ce";
const answer = (over: Record<string, unknown> = {}) => adminRsvpSchema.parse({ name: "Contoh Ibu Sari", organization: "Keluarga Sari", attendance: "yes", party_size: 2, dietary: ["allergy"], allergy_details: "Kacang", idempotency_key: KEY, ...over });
const load = async () => { vi.resetModules(); return import("./responses"); };

beforeEach(() => {
  db.source = true; db.rsvps = []; db.inserted = []; db.conflict = null;
  db.invitations = [{ id: GUEST, event_id: EVENT, active: true }];
});

it("saves the answer as entered by the committee, with the guest's needs and no consents", async () => {
  const { addAdminRsvp } = await load();
  await addAdminRsvp(EVENT, answer());
  expect(db.inserted).toHaveLength(1);
  expect(db.inserted[0]).toMatchObject({
    event_id: EVENT, source: "admin", invitation_id: null, name: "Contoh Ibu Sari", party_size: 2, dietary: ["allergy"], has_allergy: true,
    allergy_details: "Kacang", whatsapp_consent: false, photo_opt_out: false, email: "", companion_names: [], idempotency_key: KEY,
  });
  expect(db.inserted[0].request_hash).toMatch(/^[0-9a-f]{64}$/);
});

it("ties the answer to a guest on the invitation list", async () => {
  const { addAdminRsvp } = await load();
  await addAdminRsvp(EVENT, answer({ invitation_id: GUEST }));
  expect(db.inserted[0]).toMatchObject({ invitation_id: GUEST, source: "admin" });
});

it("refuses a guest whose link was revoked, and one not on this event's list", async () => {
  const { addAdminRsvp } = await load();
  db.invitations = [{ id: GUEST, event_id: EVENT, active: false }];
  await expect(addAdminRsvp(EVENT, answer({ invitation_id: GUEST }))).rejects.toMatchObject({ status: 409 });
  db.invitations = [];
  await expect(addAdminRsvp(EVENT, answer({ invitation_id: GUEST }))).rejects.toMatchObject({ status: 404 });
  expect(db.inserted).toHaveLength(0);
});

it("a double tap returns the answer already saved; a guest who already answered is refused", async () => {
  const { addAdminRsvp } = await load();
  db.rsvps = [{ id: "bbbbbbbb-0000-4000-8000-000000000001", event_id: EVENT, idempotency_key: KEY, name: "Contoh Ibu Sari" }];
  db.conflict = "key";
  await expect(addAdminRsvp(EVENT, answer())).resolves.toMatchObject({ id: "bbbbbbbb-0000-4000-8000-000000000001" });
  db.rsvps = [];
  db.conflict = "invitation";
  await expect(addAdminRsvp(EVENT, answer({ invitation_id: GUEST }))).rejects.toMatchObject({ status: 409, message: expect.stringContaining("sudah menjawab") });
});

it("before migration 202612080001 it names the migration and saves nothing", async () => {
  db.source = false;
  const { addAdminRsvp, rsvpFields } = await load();
  await expect(addAdminRsvp(EVENT, answer())).rejects.toMatchObject({ status: 503, message: expect.stringContaining("202612080001_rsvp_admin_entry.sql") });
  expect(db.inserted).toHaveLength(0);
  expect(await rsvpFields()).not.toContain("source");
});

const OWN = "cccccccc-0000-4000-8000-000000000001";
const edit = (over: Record<string, unknown> = {}) => adminRsvpEditSchema.parse({ name: "Contoh Ibu Sari", organization: "Keluarga Sari", attendance: "no", ...over });

it("changes an answer the committee entered, and keeps its key, hash and link", async () => {
  const { updateAdminRsvp } = await load();
  db.rsvps = [{ id: OWN, event_id: EVENT, source: "admin", invitation_id: GUEST, idempotency_key: KEY, request_hash: "a".repeat(64), party_size: 3, dietary: ["allergy"], has_allergy: true, allergy_details: "Kacang" }];
  await updateAdminRsvp(EVENT, OWN, edit());
  expect(db.rsvps[0]).toMatchObject({ attendance: "no", party_size: 1, dietary: [], has_allergy: false, allergy_details: "", source: "admin", invitation_id: GUEST, idempotency_key: KEY, request_hash: "a".repeat(64) });
  expect(db.rsvps[0].updated_at).toEqual(expect.any(String));
});

it("deletes an answer the committee entered", async () => {
  const { deleteAdminRsvp } = await load();
  db.rsvps = [{ id: OWN, event_id: EVENT, source: "admin" }];
  await deleteAdminRsvp(EVENT, OWN);
  expect(db.rsvps).toHaveLength(0);
});

it("never changes or deletes a guest's own answer, or one of another event", async () => {
  const { deleteAdminRsvp, updateAdminRsvp } = await load();
  db.rsvps = [{ id: OWN, event_id: EVENT, source: "guest", name: "Tamu Asli" }];
  await expect(updateAdminRsvp(EVENT, OWN, edit())).rejects.toMatchObject({ status: 409 });
  await expect(deleteAdminRsvp(EVENT, OWN)).rejects.toMatchObject({ status: 409 });
  await expect(deleteAdminRsvp("10f3a511-2331-4000-8000-000000000002", OWN)).rejects.toMatchObject({ status: 404 });
  expect(db.rsvps).toEqual([{ id: OWN, event_id: EVENT, source: "guest", name: "Tamu Asli" }]);
});
