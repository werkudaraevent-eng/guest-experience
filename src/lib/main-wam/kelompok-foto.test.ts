import { describe, expect, it } from "vitest";
import {
  canChange, changesLeft, isTeamPhotoKeyOf, TEAM_PHOTO_BYTES, TEAM_PHOTO_MAX_CHANGES, teamPhotoConfirmSchema, teamPhotoKey,
  teamPhotoStartSchema, teamPhotoState, teamPhotoVersion,
} from "./kelompok-foto";

/* Foto kelompok: "maksimal 2x" is 2 uploads in total per kelompok, the first one counted. */

const GROUP = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const PHOTO = "00000000-0000-4000-8000-0000000000aa";

describe("the limit", () => {
  it("is 2 uploads in total", () => {
    expect(TEAM_PHOTO_MAX_CHANGES).toBe(2);
    expect([0, 1, 2, 3].map(changesLeft)).toEqual([2, 1, 0, 0]);
    expect([0, 1, 2, 3].map(canChange)).toEqual([true, true, false, false]);
  });
  it("never goes below 0 or trusts odd numbers", () => {
    expect(changesLeft(-4)).toBe(2);
    expect(changesLeft(Number.NaN)).toBe(2);
    expect(changesLeft(1.7)).toBe(1);
  });
  it("tells the button what to say: open with what is left, used up, or waiting", () => {
    expect(teamPhotoState({ ready: true, changes: 0 })).toEqual({ kind: "open", left: 2 });
    expect(teamPhotoState({ ready: true, changes: 1 })).toEqual({ kind: "open", left: 1 });
    expect(teamPhotoState({ ready: true, changes: 2 })).toEqual({ kind: "used" });
    expect(teamPhotoState({ ready: false, changes: 0 })).toEqual({ kind: "waiting" });
  });
});

describe("keys and requests", () => {
  it("keeps a kelompok's photo in its own folder, and refuses another kelompok's key", () => {
    const key = teamPhotoKey(GROUP, PHOTO);
    expect(key).toBe(`main-wam/kelompok/${GROUP}/${PHOTO}.jpg`);
    expect(isTeamPhotoKeyOf(key, GROUP)).toBe(true);
    expect(isTeamPhotoKeyOf(key, OTHER)).toBe(false);
    expect(isTeamPhotoKeyOf(`main-wam/kelompok/${GROUP}/../${PHOTO}.jpg`, GROUP)).toBe(false);
    expect(isTeamPhotoKeyOf(`main-wam/ceklis/${PHOTO}.jpg`, GROUP)).toBe(false);
  });
  it("accepts a size up to the limit only, and a token of the signed shape", () => {
    expect(teamPhotoStartSchema.safeParse({ size: TEAM_PHOTO_BYTES }).success).toBe(true);
    expect(teamPhotoStartSchema.safeParse({ size: TEAM_PHOTO_BYTES + 1 }).success).toBe(false);
    expect(teamPhotoStartSchema.safeParse({ size: 0 }).success).toBe(false);
    expect(teamPhotoConfirmSchema.safeParse({ size: 10, key: "k", token: `1700000000.${"a".repeat(64)}` }).success).toBe(true);
    expect(teamPhotoConfirmSchema.safeParse({ size: 10, key: "k", token: "nope" }).success).toBe(false);
  });
  it("versions the photo by its last change", () => {
    expect(teamPhotoVersion("2026-12-24T01:00:00Z")).toBe(String(Date.parse("2026-12-24T01:00:00Z")));
    expect(teamPhotoVersion(null)).toBe("1");
  });
});
