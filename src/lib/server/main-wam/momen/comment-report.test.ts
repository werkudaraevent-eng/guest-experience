import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamViewer } from "@/lib/main-wam/types";

/* Laporkan komentar: only a shown comment of someone else on a post the person sees, one report per person. */

type Call = { table: string; ops: [string, unknown[]][] };
let calls: Call[] = [];
let comment: { employee_id: string } | null = null;
const PHOTO = { id: "33333333-3333-4333-8333-333333333333", owner_id: "sari", audience: "semua", group_id: null, session_id: null, width: 4, height: 5, taken_at: "2026-01-05T03:00:00Z", created_at: "2026-01-05T03:00:00Z", visible_at: "2026-01-05T03:00:05Z", status: "tampil", file_key: "x", thumb_key: null, tile_key: null };

function from(table: string) {
  const call: Call = { table, ops: [] };
  calls.push(call);
  const chain: Record<string | symbol, unknown> = new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") return (resolve: (value: unknown) => void) => resolve({ data: table === "mw_photos" ? PHOTO : table === "mw_photo_comments" ? comment : null, error: null });
      return (...args: unknown[]) => { call.ops.push([String(prop), args]); return chain; };
    },
  });
  return chain;
}
const rpc = vi.fn(async () => ({ data: true, error: null }));
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from, rpc }) }));
vi.mock("../../config", async original => ({ ...(await original<object>()), rateLimitSecret: () => "r".repeat(40) }));

const { reportComment } = await import("./feed");
const viewer = { id: "bima", name: "Bima", roles: [], group: null } as unknown as MainWamViewer;
const COMMENT = "55555555-5555-4555-8555-555555555555";

beforeEach(() => { calls = []; comment = { employee_id: "sari" }; rpc.mockClear(); });

describe("reportComment", () => {
  it("keeps one report per person and never overwrites the first", async () => {
    await reportComment(viewer, PHOTO.id, COMMENT, { reason: "spam" });
    const saved = calls.find(call => call.table === "mw_photo_comment_reports")!.ops.find(([op]) => op === "upsert")!;
    expect(saved[1]).toEqual([{ comment_id: COMMENT, reporter_id: "bima", reason: "spam" }, { onConflict: "comment_id,reporter_id", ignoreDuplicates: true }]);
  });

  it("looks for the comment on that post and only while it is shown", async () => {
    comment = null;
    await expect(reportComment(viewer, PHOTO.id, COMMENT, { reason: "kasar" })).rejects.toMatchObject({ status: 404 });
    expect(calls.find(call => call.table === "mw_photo_comments")!.ops).toEqual(expect.arrayContaining([["eq", ["photo_id", PHOTO.id]], ["eq", ["status", "tampil"]]]));
    expect(calls.some(call => call.table === "mw_photo_comment_reports")).toBe(false);
  });

  it("refuses the person's own comment", async () => {
    comment = { employee_id: "bima" };
    await expect(reportComment(viewer, PHOTO.id, COMMENT, { reason: "kasar" })).rejects.toMatchObject({ status: 409 });
  });
});
