import { describe, expect, it, vi } from "vitest";
import { inChunks, isSchemaMissingError, PAGE_SIZE, readAllPages } from "./postgrest";

vi.mock("server-only", () => ({}));

describe("isSchemaMissingError", () => {
  it("recognises explicit schema/function missing codes", () => {
    for (const code of ["42P01", "PGRST205", "42703", "PGRST204", "42883", "PGRST202"]) {
      expect(isSchemaMissingError({ code, message: "anything" })).toBe(true);
    }
  });

  it("never swallows coded constraint or permission errors even when the message mentions the table", () => {
    expect(isSchemaMissingError({ code: "23505", message: 'duplicate key value violates unique constraint "employees_nip_idx"' }, /employees/)).toBe(false);
    expect(isSchemaMissingError({ code: "23514", message: 'new row for relation "employees" violates check constraint' }, /employees/)).toBe(false);
    expect(isSchemaMissingError({ code: "23503", message: 'update or delete on table "pw_accounts"' }, /pw_/)).toBe(false);
    expect(isSchemaMissingError({ code: "42501", message: 'permission denied for table "donations"' }, /donations/)).toBe(false);
  });

  it("only uses regex fallback when error.code is absent and text indicates a missing schema object", () => {
    expect(isSchemaMissingError({ message: 'relation "public.employees" does not exist' }, /employees/)).toBe(true);
    expect(isSchemaMissingError({ message: "connection timeout on employees" }, /employees/)).toBe(false);
  });
});

describe("readAllPages", () => {
  it("reads multiple pages past Supabase's 1,000-row cap", async () => {
    const rows = Array.from({ length: PAGE_SIZE + 250 }, (_, i) => ({ id: i }));
    const calls: [number, number][] = [];
    const res = await readAllPages(async (from, to) => {
      calls.push([from, to]);
      return { data: rows.slice(from, to + 1), error: null };
    });
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(PAGE_SIZE + 250);
    expect(calls).toEqual([[0, PAGE_SIZE - 1], [PAGE_SIZE, PAGE_SIZE * 2 - 1]]);
  });

  it("stops immediately on error", async () => {
    const res = await readAllPages(async () => ({ data: null, error: { code: "500", message: "boom" } }));
    expect(res).toEqual({ data: null, error: { code: "500", message: "boom" } });
  });
});

describe("inChunks", () => {
  it("splits large ID arrays into bounded chunks", async () => {
    const seen: number[][] = [];
    const result = await inChunks([1, 2, 3, 4, 5], async chunk => { seen.push(chunk); return chunk.map(n => n * 10); }, 2);
    expect(seen).toEqual([[1, 2], [3, 4], [5]]);
    expect(result).toEqual([10, 20, 30, 40, 50]);
  });
});
