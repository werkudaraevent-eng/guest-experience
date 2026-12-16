import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FormSave } from "@/lib/leadership-reset/form";

const VALID_KEY = "refleksi-kunci-valid-123456789012";
const VALID_HASH = createHash("sha256").update(VALID_KEY, "utf8").digest("hex");

const state = vi.hoisted(() => ({
  admin: null as { kind: string } | null,
  deleted: [] as string[],
}));

function makeQuery(table: string) {
  const builder: Record<string, unknown> = {};
  builder.select = () => builder;
  builder.eq = () => builder;
  builder.order = () => builder;
  builder.limit = () => builder;
  builder.update = () => builder;
  builder.delete = () => ({
    eq: (_col: string, id: string) => {
      state.deleted.push(id);
      return Promise.resolve({ error: null });
    },
  });
  builder.maybeSingle = () =>
    Promise.resolve({
      data:
        table === "lr_form"
          ? {
              content: null,
              is_open: true,
              admin_key_hash: VALID_HASH,
              coach_key_hash: null,
              coach_key_at: null,
              coach_seen_at: null,
            }
          : null,
      error: null,
    });
  builder.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve({
      data:
        table === "lr_responses"
          ? [
              {
                id: "resp-1",
                name: "Leader Contoh",
                team: "CoE",
                target_status: "tercapai",
                answers: [],
                created_at: "2026-11-20T01:00:00Z",
                updated_at: "2026-11-20T01:00:00Z",
              },
            ]
          : null,
      error: null,
    }).then(resolve);
  return builder;
}

vi.mock("server-only", () => ({}));
vi.mock("./supabase/admin", () => ({
  createPrivilegedClient: () => ({ from: makeQuery }),
}));
vi.mock("./admin-session", () => ({
  currentAdmin: async () => state.admin,
}));

const { cmsExcel, cmsView, deleteResponse, opensCms, saveForm } = await import("./leadership-reset");

const sampleSave: FormSave = {
  isOpen: true,
  content: {
    title: "Leadership Reset",
    tagline: "",
    coach: "Coach Contoh",
    trainingDate: "2026-12-01",
    deadline: null,
    intro: "",
    privacy: "",
    statusQuestion: "Bagaimana progres targetmu?",
    closing: "",
    questions: [{ id: "q1", label: "Apa pelajaran utama?", hint: "", starters: [], for: "semua", required: true, enabled: true }],
  },
};

beforeEach(() => {
  state.admin = null;
  state.deleted = [];
});

describe("Refleksi Leader CMS auth", () => {
  it("refuses unauthenticated CMS access without a valid key (401)", async () => {
    await expect(cmsView(null)).rejects.toMatchObject({ status: 401 });
    await expect(saveForm(null, sampleSave)).rejects.toMatchObject({ status: 401 });
    await expect(deleteResponse(null, "resp-1")).rejects.toMatchObject({ status: 401 });
    await expect(cmsExcel(null)).rejects.toMatchObject({ status: 401 });
    await expect(cmsView("wrong-key-999999")).rejects.toMatchObject({ status: 401 });
    expect(await opensCms("wrong-key-999999")).toBe(false);
  });

  it("allows authenticated admins without a key", async () => {
    state.admin = { kind: "super" };
    const view = await cmsView(null);
    expect(view.migrated).toBe(true);
    expect(view.responses).toHaveLength(1);
    await expect(saveForm(null, sampleSave)).resolves.toMatchObject({ migrated: true });
    await expect(deleteResponse(null, "resp-1")).resolves.toMatchObject({ migrated: true });
    expect(state.deleted).toEqual(["resp-1"]);
    const xlsx = await cmsExcel(null);
    expect(Buffer.isBuffer(xlsx)).toBe(true);
  });

  it("allows key-holder access when admin_key_hash matches in constant time", async () => {
    expect(await opensCms(VALID_KEY)).toBe(true);
    const view = await cmsView(VALID_KEY);
    expect(view.responses).toHaveLength(1);
    await expect(saveForm(VALID_KEY, sampleSave)).resolves.toMatchObject({ migrated: true });
    const xlsx = await cmsExcel(VALID_KEY);
    expect(Buffer.isBuffer(xlsx)).toBe(true);
  });
});
