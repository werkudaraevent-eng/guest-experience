import { beforeEach, describe, expect, it, vi } from "vitest";
import { isLabSession, labCloseNow, labHoursSchema, labOpenNow, labPhase, labRowKeys, labRowPattern, labStartSchema, LAB_HOURS, LAB_HOURS_KEY, LAB_MAX_BYTES, LAB_MAX_FILES, LAB_MAX_GB } from "@/lib/main-wam/ai-lab";
import { idAiLab } from "@/lib/main-wam/i18n/id/ai-lab";
import { enAiLab } from "@/lib/main-wam/i18n/en/ai-lab";
import { callsOf, fake, newRequest } from "./fake-db.test-helper";

/* AI Lab's files: only while uploads are open, only what the server agreed, never another kelompok's. Made-up kelompok. */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./spill", () => ({ spillNow: async () => undefined }));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "contoh" }));
const store = vi.hoisted(() => ({ there: true, removed: [] as string[] }));
vi.mock("../r2", () => ({
  isR2Configured: () => true, presignUpload: async (key: string) => `https://simpan.contoh/${key}`,
  presignDownload: async (key: string, { filename }: { filename?: string }) => `https://simpan.contoh/${key}?nama=${filename}`,
  removeObjects: async (keys: string[]) => { store.removed.push(...keys); }, uploadedStart: async () => { if (!store.there) throw Object.assign(new Error("belum"), { status: 422 }); return new Uint8Array(); },
}));

const { confirmLabUpload, labBoard, labCollectAddress, labFileAddress, labView, removeLabFile, setLabHours, startLabUpload } = await import("./ai-lab");
type Context = Parameters<typeof labView>[0];

const [A, B] = ["1", "2"].map(n => `0000000a-0000-4000-8000-00000000000${n}`);
const who = (over: Record<string, unknown> = {}) => ({ viewer: { id: "p1", name: "Rani", roles: [], department: "Contoh", group: { id: A, number: 1, name: "Tim 1", coordinator: false }, ...over } }) as unknown as Context;
const other = who({ group: { id: B, number: 2, name: "Tim 2" } });
let rows = new Map<string, unknown>();
const OPEN = new Date("2027-01-06T12:00:00+07:00"), EARLY = new Date("2027-01-06T08:00:00+07:00"), LATE = new Date("2027-01-06T14:10:00+07:00");
const FILE = { name: "Presentasi.pptx", size: 1000 };

beforeEach(() => {
  rows = new Map();
  store.there = true;
  store.removed = [];
  newRequest(false);
  fake.answer = q => {
    if (q.table === "mw_groups") return { data: [{ id: A, number: 1, name: "Tim 1" }, { id: B, number: 2, name: "Tim 2" }] };
    const [insert] = callsOf(q, "insert"), [upsert] = callsOf(q, "upsert");
    if (insert || upsert) {
      const row = (insert ?? upsert)[0] as { key: string; value: unknown };
      if (insert && rows.has(row.key)) return { data: null, error: { code: "23505", message: "duplicate" } };
      rows.set(row.key, row.value);
      return { data: null };
    }
    if (callsOf(q, "delete").length) {
      const where = Object.fromEntries(callsOf(q, "eq") as [string, string][]);
      if ((rows.get(where.key) as { id: string } | undefined)?.id === where["value->>id"]) rows.delete(where.key);
      return { data: null };
    }
    const [[filter]] = callsOf(q, "or") as [[string]];
    const wanted = filter.split(",").map(part => new RegExp(`^${part.replace(/^key\.(eq|like)\./, "").replace(/%/g, ".*")}$`));
    return { data: [...rows].filter(([key]) => wanted.some(pattern => pattern.test(key))).map(([key, value]) => ({ key, value })) };
  };
});

const upload = async (context = who(), at = OPEN, file = FILE) => {
  const { key, token } = await startLabUpload(context, file, at);
  return confirmLabUpload(context, { ...file, key, token }, at);
};

describe("a kelompok's files", () => {
  it("lists what was uploaded for its own members only, without the storage key", async () => {
    const [file] = (await upload()).mine!.files;
    expect(file).toEqual({ id: expect.any(String), name: "Presentasi.pptx", size: 1000, by: "Rani", at: OPEN.toISOString() });
    expect((await labView(who({ id: "p2" }), OPEN)).mine!.files).toHaveLength(1);
    expect((await labView(other, OPEN)).mine!.files).toEqual([]);
    expect(await labFileAddress(who(), file.id)).toContain(`/main-wam/ai-lab/${A}/`);
    await expect(labFileAddress(other, file.id)).rejects.toMatchObject({ status: 404 });
    await removeLabFile(other, file.id, OPEN);
    expect((await labView(who(), OPEN)).mine!.files).toHaveLength(1);
    expect(labRowKeys(A).every(key => /^mwp_[a-z0-9_]{2,36}$/.test(key))).toBe(true);
    expect(labRowPattern(A)).toBe("mwp_0000000a000040008000000000000001_f%");
  });

  it("takes and deletes files only while open; an upload agreed before closing may finish", async () => {
    for (const time of [EARLY, LATE]) await expect(startLabUpload(who(), FILE, time)).rejects.toMatchObject({ status: 409 });
    const { key, token } = await startLabUpload(who(), FILE, new Date("2027-01-06T13:59:00+07:00"));
    const view = await confirmLabUpload(who(), { ...FILE, key, token }, LATE);
    expect(view.phase).toBe("tutup");
    await expect(removeLabFile(who(), view.mine!.files[0].id, LATE)).rejects.toMatchObject({ status: 409 });
    await expect(confirmLabUpload(who(), { ...FILE, key, token }, new Date("2027-01-06T17:00:00+07:00"))).rejects.toMatchObject({ status: 403 });
    expect(rows.size).toBe(1);
  });

  it("refuses another upload than the agreed one, and one that never arrived whole", async () => {
    const { key, token } = await startLabUpload(who(), FILE, OPEN);
    await expect(confirmLabUpload(other, { ...FILE, key, token }, OPEN)).rejects.toMatchObject({ status: 403 });
    await expect(confirmLabUpload(who(), { ...FILE, size: 999, key, token }, OPEN)).rejects.toMatchObject({ status: 403 });
    store.there = false;
    await expect(confirmLabUpload(who(), { ...FILE, key, token }, OPEN)).rejects.toMatchObject({ status: 422 });
    expect(store.removed).toEqual([key]);
    expect(rows.size).toBe(0);
  });

  it("holds 99 at most, two members at once included, and a deleted one makes room", async () => {
    await Promise.all([upload(), upload(who({ id: "p2" }))]);
    expect(rows.size).toBe(2);
    for (let n = 2; n < LAB_MAX_FILES; n++) await upload();
    await expect(startLabUpload(who(), FILE, OPEN)).rejects.toMatchObject({ status: 409 });
    const [first] = (await labView(who(), OPEN)).mine!.files;
    expect((await removeLabFile(who(), first.id, OPEN)).mine!.files).toHaveLength(LAB_MAX_FILES - 1);
    expect(store.removed).toHaveLength(1);
    await upload();
  });

  it("gives CoE and people without a kelompok the description only", async () => {
    for (const reader of [who({ department: "CoE" }), who({ group: null })]) {
      expect((await labView(reader, OPEN)).mine).toBeNull();
      await expect(startLabUpload(reader, FILE, OPEN)).rejects.toMatchObject({ status: 403 });
    }
  });
});

describe("Admin", () => {
  it("collects every kelompok's files under its number, and sets the hours", async () => {
    const [file] = (await upload(other)).mine!.files;
    const board = await labBoard(OPEN);
    expect(board.groups.map(group => group.files.length)).toEqual([0, 1]);
    expect(await labCollectAddress(B, file.id)).toContain("nama=Kelompok-2_Presentasi.pptx");
    await expect(labCollectAddress(A, file.id)).rejects.toMatchObject({ status: 404 });
    expect((await setLabHours({ open: LATE.toISOString(), close: null }, OPEN)).phase).toBe("belum");
    expect(rows.has(LAB_HOURS_KEY)).toBe(true);
    await expect(startLabUpload(who(), FILE, OPEN)).rejects.toMatchObject({ status: 409 });
  });

  it("opens and closes now, whatever the hours were", () => {
    for (const time of [EARLY, OPEN, LATE]) {
      expect(labPhase(labOpenNow(LAB_HOURS, time), time.getTime())).toBe("buka");
      const closed = labCloseNow(LAB_HOURS, time);
      expect(labPhase(closed, time.getTime())).toBe("tutup");
      expect(labHoursSchema.safeParse(closed).success).toBe(true);
    }
    expect(labOpenNow(LAB_HOURS, OPEN).close).toBe(LAB_HOURS.close);
    expect(labHoursSchema.safeParse({ open: LAB_HOURS.close, close: LAB_HOURS.open }).success).toBe(false);
  });
});

describe("the words and names", () => {
  it("take any kind of file, up to what storage takes at once, in words that name the limits", () => {
    for (const name of ["a.pptx", "a.zip", "a.psd", "a.html", "tanpa akhiran"]) expect(labStartSchema.safeParse({ name, size: LAB_MAX_BYTES }).success, name).toBe(true);
    for (const input of [{ name: "a.pptx", size: LAB_MAX_BYTES + 1 }, { name: "a.pptx", size: 0 }, { name: " ", size: 1 }]) expect(labStartSchema.safeParse(input).success).toBe(false);
    for (const words of [idAiLab, enAiLab]) {
      expect(words["srv.lab.big"]).toContain(`${LAB_MAX_GB} GB`);
      expect(words["srv.lab.full"]).toContain(` ${LAB_MAX_FILES} file`);
    }
  });

  it("open from the presentation under each of its names, not from the market", () => {
    for (const title of ["AI Lab", "AI Workshop", "Gelar Karya"]) expect(isLabSession(title), title).toBe(true);
    for (const title of ["The Pasar Loop", "The Local Loop", "Sesi Kelompok", "Makan siang"]) expect(isLabSession(title), title).toBe(false);
  });

  it("say nothing about how the work is judged", () => {
    for (const words of [idAiLab, enAiLab]) expect(Object.values(words).join(" ")).not.toMatch(/\bnilai|penilai|bobot|kriteria|juri|\bpoin\b|persen|%|score|scoring|judg|jury|criteri|weight|\bpoints\b/i);
  });
});
