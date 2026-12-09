import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { noCodeColumn, withoutCode } = await import("./store");

describe("Hosting before the short-address migration (10 Dec 2026)", () => {
  it("knows the missing guest code column by the database's own answers, and nothing else", () => {
    expect(noCodeColumn({ code: "42703", message: "column hosting_guests.code does not exist" })).toBe(true);
    expect(noCodeColumn({ code: "PGRST204", message: "Could not find the 'code' column of 'hosting_guests' in the schema cache" })).toBe(true);
    expect(noCodeColumn({ code: "42703", message: "column hosting_guests.phone_key does not exist" })).toBe(false);
    expect(noCodeColumn({ code: "23505", message: "duplicate key value violates unique constraint \"hosting_guests_by_code\"" })).toBe(false);
    expect(noCodeColumn(null)).toBe(false);
  });
  it("reads the same columns without the code, joins included", () => {
    expect(withoutCode("id,visit_id,code,name")).toBe("id,visit_id,name");
    expect(withoutCode("id,code,name,hosting_visits(title,visit_date,status)")).toBe("id,name,hosting_visits(title,visit_date,status)");
  });
});
