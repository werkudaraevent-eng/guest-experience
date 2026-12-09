import { expect, it } from "vitest";
import { birthdayIsOn, isTemplateKind, playlistOf, tvItemKinds } from "./tv";
import { employeePatchSchema } from "@/lib/employees";

it("knows the Ulang tahun karyawan template and keeps it to one row", () => {
  expect(tvItemKinds).toContain("ultah_karyawan");
  expect(isTemplateKind("ultah_karyawan")).toBe(true);
});

it("matches a birthday on its day and month, whatever the year", () => {
  expect(birthdayIsOn("1995-03-09", "2026-03-09")).toBe(true);
  expect(birthdayIsOn("1995-03-09", "2026-03-10")).toBe(false);
  expect(birthdayIsOn("", "2026-03-09")).toBe(false);
  expect(birthdayIsOn(null, "2026-03-09")).toBe(false);
});

it("keeps 29 February on 28 February in a year without it", () => {
  expect(birthdayIsOn("1996-02-29", "2027-02-28")).toBe(true);
  expect(birthdayIsOn("1996-02-29", "2028-02-28")).toBe(false);
  expect(birthdayIsOn("1996-02-29", "2028-02-29")).toBe(true);
});

it("plays one birthday card per person born today, and passes over the row with none", () => {
  const feed = { settings: { mode: "bergilir" }, slides: [], playlist: [{ id: "row1", kind: "ultah_karyawan", title: "", body: "", seconds: 12 }],
    birthdays: [{ id: "e1", name: "Budi Santoso", call: "Budi", day: "9", month: "MAR" }, { id: "e2", name: "Sari Dewi", call: "Sari", day: "9", month: "MAR" }] };
  const items = playlistOf(feed as never);
  expect(items).toHaveLength(2);
  expect(items[0]).toMatchObject({ kind: "ultah", seconds: 12, birthday: { name: "Budi Santoso", call: "Budi", day: "9", month: "MAR", photo: "" } });
  expect(playlistOf({ ...feed, birthdays: [] } as never)).toHaveLength(0);
});

it("accepts an empty or a past birth date and refuses a future or a broken one", () => {
  expect(employeePatchSchema.safeParse({ birth_date: "" }).success).toBe(true);
  expect(employeePatchSchema.safeParse({ birth_date: "1995-03-09" }).success).toBe(true);
  expect(employeePatchSchema.safeParse({ birth_date: "2999-01-01" }).success).toBe(false);
  expect(employeePatchSchema.safeParse({ birth_date: "09/03/1995" }).success).toBe(false);
});

it("puts a person's photo on their card, cut out only when it has one", () => {
  const feed = { settings: { mode: "bergilir" }, slides: [], playlist: [{ id: "row1", kind: "ultah_karyawan", title: "", body: "", seconds: 12 }],
    birthdays: [{ id: "e1", name: "Budi", call: "Budi", day: "9", month: "MAR", photo: "/api/tv/foto-ulang-tahun/abc?v=1", cut: true }, { id: "e2", name: "Sari", call: "Sari", day: "9", month: "MAR", photo: "", cut: true }] };
  const [withPhoto, without] = playlistOf(feed as never);
  expect(withPhoto).toMatchObject({ birthday: { photo: "/api/tv/foto-ulang-tahun/abc?v=1", cut: true } });
  expect(without).toMatchObject({ birthday: { photo: "", cut: false } });
});
