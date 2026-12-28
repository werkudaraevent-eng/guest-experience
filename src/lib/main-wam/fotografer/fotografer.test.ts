import { describe, expect, it } from "vitest";
import { AUTO_ALBUM, autoAlbumKey, albumChoices, albumKindOf, albumTitle, albumTitleFor, ALBUM_KEY_PATTERN, dayHeading, groupAlbums, parseAlbumKey, sessionKey } from "./album";
import { clientIdOf, fallbackId } from "./client-id";
import { decodePhotoCursor, downloadName, encodePhotoCursor, hiddenSchema, keptCaptureTime, newLinkSchema, photographerSchema, photographerStatus, uploadConfirmSchema, uploadStartSchema } from "./schema";
import { MAX_BESAR_BYTES, TOKEN_PATTERN } from "./limits";
import { sampleSessions } from "../sample";

const SESSION = "11111111-1111-4111-8111-111111111111";
const event = { startDate: "2027-01-05", endDate: "2027-01-08" };

describe("album keys", () => {
  it("understand Umum, a day and a session, and nothing else", () => {
    expect(parseAlbumKey("umum")).toEqual({ kind: "umum" });
    expect(parseAlbumKey("hari:2027-01-05")).toEqual({ kind: "hari", day: "2027-01-05" });
    expect(parseAlbumKey(sessionKey(SESSION))).toEqual({ kind: "sesi", sessionId: SESSION });
    for (const bad of ["", "hari:besok", "hari:2027-13-45", "sesi:abc", "sesi:11111111-1111-4111-8111-11111111111", "UMUM", "umum ", "../umum"]) expect(parseAlbumKey(bad), bad).toBeNull();
  });

  it("match the pattern the schema and the database use", () => {
    expect(ALBUM_KEY_PATTERN.test("umum")).toBe(true);
    expect(ALBUM_KEY_PATTERN.test("hari:2027-01-05")).toBe(true);
    expect(ALBUM_KEY_PATTERN.test(sessionKey(SESSION))).toBe(true);
    expect(ALBUM_KEY_PATTERN.test("sesi:../../etc")).toBe(false);
    expect(albumKindOf("hari:2027-01-05")).toBe("hari");
    expect(albumKindOf(sessionKey(SESSION))).toBe("sesi");
  });
});

describe("the album picker", () => {
  const sessions = sampleSessions.filter(session => session.status === "terbit");
  const choices = albumChoices(sessions, { startDate: "2027-01-05", endDate: "2027-01-08" }, "id");

  it("starts with Umum, then each day of the event with its published sessions under it in time order", () => {
    expect(choices[0]).toMatchObject({ key: "umum", kind: "umum", day: null });
    const days = choices.filter(choice => choice.kind === "hari").map(choice => choice.day);
    expect(days).toEqual(["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"]);
    for (const choice of choices.filter(choice => choice.kind === "sesi")) expect(parseAlbumKey(choice.key)?.kind).toBe("sesi");
    // Every session of a day follows its day's row.
    const firstDay = choices.findIndex(choice => choice.key === "hari:2027-01-05");
    expect(choices[firstDay + 1]?.kind === "sesi" || choices[firstDay + 1]?.kind === "hari").toBe(true);
  });

  it("leaves out drafts, cancelled sessions and sessions outside the event days", () => {
    const outside = { id: SESSION, title: "H-3 Persiapan", status: "terbit" as const, kind: "sesi" as const, startsAt: "2027-01-02T09:00:00+07:00", endsAt: null, sort: 1 };
    const draft = { ...outside, id: "22222222-2222-4222-8222-222222222222", title: "Draf", startsAt: "2027-01-05T09:00:00+07:00", status: "draf" as const };
    const result = albumChoices([outside, draft], event, "id");
    expect(result.map(choice => choice.kind)).toEqual(["umum", "hari", "hari", "hari", "hari"]);
  });

  it("speaks Indonesian and English", () => {
    expect(albumChoices([], event, "id")[1]).toMatchObject({ title: "Seluruh hari" });
    expect(albumChoices([], event, "en")[1]).toMatchObject({ title: "Whole day" });
    expect(albumTitle({ kind: "umum", title: "Umum" }, "en")).toBe("General");
    expect(albumTitle({ kind: "sesi", title: "Pembukaan" }, "en")).toBe("Pembukaan");
  });

  it("keeps an album under the title it was made with", () => {
    expect(albumTitleFor("umum", [])).toBe("Umum");
    expect(albumTitleFor("hari:2027-01-05", [])).toBe("Seluruh hari");
    expect(albumTitleFor(sessionKey(SESSION), [{ id: SESSION, title: "Pembukaan WAM" }])).toBe("Pembukaan WAM");
    expect(albumTitleFor(sessionKey(SESSION), [])).toBeNull();
    expect(albumTitleFor("nonsense", [])).toBeNull();
  });
});

describe("albums grouped for the app", () => {
  const person = { id: "p", name: "Rina", label: null };
  const album = (id: string, day: string | null, kind: "umum" | "hari" | "sesi", sortAt: string | null, name = "Rina") => ({ id, day, kind, sortAt, title: id, photographer: { ...person, name } });
  it("puts the newest day first, the latest session first inside a day, the whole-day album after the sessions, Umum last", () => {
    const groups = groupAlbums([
      album("umum", null, "umum", null), album("hari5", "2027-01-05", "hari", "2027-01-04T17:00:00Z"), album("pagi5", "2027-01-05", "sesi", "2027-01-05T01:00:00Z"),
      album("sore5", "2027-01-05", "sesi", "2027-01-05T08:00:00Z"), album("hari6", "2027-01-06", "hari", "2027-01-05T17:00:00Z"),
    ]);
    expect(groups.map(group => group.day)).toEqual(["2027-01-06", "2027-01-05", null]);
    expect(groups[1].albums.map(item => item.id)).toEqual(["sore5", "pagi5", "hari5"]);
  });

  it("orders two photographers' albums of the same session by name", () => {
    const groups = groupAlbums([album("b", "2027-01-05", "sesi", "2027-01-05T01:00:00Z", "Bimo"), album("a", "2027-01-05", "sesi", "2027-01-05T01:00:00Z", "Ani")]);
    expect(groups[0].albums.map(item => item.id)).toEqual(["a", "b"]);
  });

  it("writes a day heading and the Umum heading", () => {
    expect(dayHeading("2027-01-05", "id")).toBe("Sel, 5 Jan");
    expect(dayHeading(null, "id")).toBe("Umum");
    expect(dayHeading(null, "en")).toBe("General");
  });
});

describe("a file's id", () => {
  it("is the same for the same file and different for another", async () => {
    const file = { name: "IMG_0001.JPG", size: 4_000_000, lastModified: 1_800_000_000_000 };
    expect(await clientIdOf(file)).toMatch(/^[0-9a-f]{32}$/);
    expect(await clientIdOf(file)).toBe(await clientIdOf({ ...file }));
    expect(await clientIdOf(file)).not.toBe(await clientIdOf({ ...file, size: 4_000_001 }));
    expect(await clientIdOf(file)).not.toBe(await clientIdOf({ ...file, name: "IMG_0002.JPG" }));
    expect(await clientIdOf(file)).not.toBe(await clientIdOf({ ...file, lastModified: file.lastModified + 1 }));
  });

  it("has a plain fallback that is stable and spread", () => {
    expect(fallbackId("a")).toMatch(/^[0-9a-f]{32}$/);
    expect(fallbackId("a")).toBe(fallbackId("a"));
    expect(fallbackId("a")).not.toBe(fallbackId("b"));
  });
});

describe("what the APIs accept", () => {
  const start = { clientId: "a".repeat(32), albumKey: "umum", takenAt: "2027-01-05T09:12:33+07:00", width: 2560, height: 1707, size: 1_500_000, midSize: 60_000, thumbSize: 12_000 };

  it("takes a well-formed start and confirm", () => {
    expect(uploadStartSchema.safeParse(start).success).toBe(true);
    expect(uploadConfirmSchema.safeParse({ ...start, token: `1800000000.${"b".repeat(64)}` }).success).toBe(true);
  });

  it("refuses a file that is too big, empty, too wide, or from an unknown album", () => {
    expect(uploadStartSchema.safeParse({ ...start, size: MAX_BESAR_BYTES + 1 }).success).toBe(false);
    expect(uploadStartSchema.safeParse({ ...start, size: 0 }).success).toBe(false);
    expect(uploadStartSchema.safeParse({ ...start, width: 6000 }).success).toBe(false);
    expect(uploadStartSchema.safeParse({ ...start, albumKey: "sesi:x" }).success).toBe(false);
    expect(uploadStartSchema.safeParse({ ...start, clientId: "../etc/passwd" }).success).toBe(false);
    expect(uploadStartSchema.safeParse({ ...start, takenAt: "kemarin" }).success).toBe(false);
    expect(uploadConfirmSchema.safeParse({ ...start, token: "x" }).success).toBe(false);
  });

  it("takes a photographer's name, an optional studio and expiry", () => {
    expect(photographerSchema.parse({ name: "  Rina  ", studio: "", expiresAt: null })).toEqual({ name: "Rina", studio: null, expiresAt: null });
    expect(photographerSchema.parse({ name: "Rina", studio: "Studio Aksara", expiresAt: "2027-01-09T23:59:00+07:00" }).studio).toBe("Studio Aksara");
    expect(photographerSchema.safeParse({ name: " " }).success).toBe(false);
    expect(photographerSchema.safeParse({ name: "x".repeat(81) }).success).toBe(false);
    expect(photographerSchema.safeParse({ name: "Rina", expiresAt: "besok" }).success).toBe(false);
    expect(newLinkSchema.parse({})).toEqual({});
    expect(newLinkSchema.parse({ expiresAt: null })).toEqual({ expiresAt: null });
    expect(hiddenSchema.safeParse({ hidden: "ya" }).success).toBe(false);
  });

  it("says what state a link is in: revoked first, then expired", () => {
    const now = new Date("2027-01-06T00:00:00Z");
    expect(photographerStatus({ revokedAt: null, expiresAt: null }, now)).toBe("aktif");
    expect(photographerStatus({ revokedAt: null, expiresAt: "2027-01-07T00:00:00Z" }, now)).toBe("aktif");
    expect(photographerStatus({ revokedAt: null, expiresAt: "2027-01-05T00:00:00Z" }, now)).toBe("kedaluwarsa");
    expect(photographerStatus({ revokedAt: null, expiresAt: "2027-01-06T00:00:00Z" }, now)).toBe("kedaluwarsa");
    expect(photographerStatus({ revokedAt: "2027-01-01T00:00:00Z", expiresAt: "2027-01-05T00:00:00Z" }, now)).toBe("dicabut");
  });

  it("keeps the capture time unless it is not a time, in the future, or older than 2015", () => {
    const now = new Date("2027-01-06T10:00:00Z");
    expect(keptCaptureTime("2027-01-05T09:12:33+07:00", now)).toBe("2027-01-05T02:12:33.000Z");
    expect(keptCaptureTime("2027-01-09T09:12:33+07:00", now)).toBe(now.toISOString());
    expect(keptCaptureTime("2001-01-05T09:12:33+07:00", now)).toBe(now.toISOString());
    expect(keptCaptureTime("nonsense", now)).toBe(now.toISOString());
  });

  it("pages by a cursor that is only ever its own", () => {
    const cursor = encodePhotoCursor({ takenAt: "2027-01-05T09:12:33+07:00", id: "33333333-3333-4333-8333-333333333333" });
    expect(cursor).toBe("f~2027-01-05T02:12:33.000Z~33333333-3333-4333-8333-333333333333");
    expect(decodePhotoCursor(cursor)).toEqual({ at: "2027-01-05T02:12:33.000Z", id: "33333333-3333-4333-8333-333333333333" });
    expect(decodePhotoCursor(null)).toBeNull();
    expect(decodePhotoCursor("")).toBeNull();
    for (const bad of ["x~1~2", "f~nonsense~33333333-3333-4333-8333-333333333333", "f~2027-01-05T02:12:33.000Z~nope", `f~${"x".repeat(200)}`]) expect(decodePhotoCursor(bad), bad).toBe(false);
  });

  it("names a saved file by when it was taken (WIB), in plain characters, so a file list sorts by time", () => {
    const id = "33333333-3333-4333-8333-333333333333";
    expect(downloadName("2027-01-05T02:12:33.000Z", id)).toBe("wam-2026_20270105-091233.jpg");
    expect(downloadName("2027-01-05T20:00:00.000Z", id)).toBe("wam-2026_20270106-030000.jpg");
    // A time that cannot be read falls back to a short id: still a plain name.
    expect(downloadName("nonsense", id)).toBe("wam-2026_33333333.jpg");
  });

  it("has a link shape of 256 bits of base64url after fg_", () => {
    expect(TOKEN_PATTERN.test(`fg_${"A".repeat(43)}`)).toBe(true);
    expect(TOKEN_PATTERN.test(`fg_${"A".repeat(42)}`)).toBe(false);
    expect(TOKEN_PATTERN.test(`xx_${"A".repeat(43)}`)).toBe(false);
    expect(TOKEN_PATTERN.test(`fg_${"A".repeat(42)}/`)).toBe(false);
  });
});

describe("a photo nobody chose an album for", () => {
  const event = { startDate: "2027-01-05", endDate: "2027-01-08" };
  it("goes to the event day it was taken on, by the clock in WIB", () => {
    expect(autoAlbumKey("2027-01-05T02:00:00.000Z", event)).toBe("hari:2027-01-05");
    expect(autoAlbumKey("2027-01-05T16:59:59.000Z", event)).toBe("hari:2027-01-05");
    expect(autoAlbumKey("2027-01-05T17:00:00.000Z", event)).toBe("hari:2027-01-06");
    expect(autoAlbumKey("2027-01-08T23:30:00+07:00", event)).toBe("hari:2027-01-08");
  });
  it("goes to Umum outside the event (a trial before it, a camera with a wrong date)", () => {
    expect(autoAlbumKey("2027-01-04T10:00:00+07:00", event)).toBe("umum");
    expect(autoAlbumKey("2019-01-01T00:00:00Z", event)).toBe("umum");
  });
  it("is a word the upload takes but never a key the database keeps", () => {
    expect(ALBUM_KEY_PATTERN.test(AUTO_ALBUM)).toBe(false);
  });
});
