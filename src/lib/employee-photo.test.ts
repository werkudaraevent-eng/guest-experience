import { describe, expect, it } from "vitest";
import { birthdayPhotoBody, birthdayPhotoKey, isBirthdayPhotoKey } from "./employee-photo";

const person = "4a5ee816-7785-46d8-a11a-dffa75f8cb38";
const other = "11111111-2222-3333-4444-555555555555";
const photo = "9b11fe43-aaaa-bbbb-cccc-dddddddddddd";

describe("birthday photo keys", () => {
  it("accepts only a key under the person's own folder", () => {
    expect(isBirthdayPhotoKey(person, birthdayPhotoKey(person, photo))).toBe(true);
    expect(isBirthdayPhotoKey(person, birthdayPhotoKey(other, photo))).toBe(false);
    expect(isBirthdayPhotoKey(person, `karyawan/ulang-tahun/${person}/../${other}/${photo}.webp`)).toBe(false);
    expect(isBirthdayPhotoKey(person, `pra-wam/tv/${photo}.webp`)).toBe(false);
    expect(isBirthdayPhotoKey(person, `${birthdayPhotoKey(person, photo)}.exe`)).toBe(false);
  });
  it("reads a start and a confirm, and refuses an empty or oversized photo", () => {
    expect(birthdayPhotoBody.safeParse({ action: "start", size: 120_000 }).success).toBe(true);
    expect(birthdayPhotoBody.safeParse({ action: "start", size: 0 }).success).toBe(false);
    expect(birthdayPhotoBody.safeParse({ action: "start", size: 50 * 1024 * 1024 }).success).toBe(false);
    expect(birthdayPhotoBody.safeParse({ action: "confirm", key: birthdayPhotoKey(person, photo), size: 1000, cut: true }).success).toBe(true);
    expect(birthdayPhotoBody.safeParse({ action: "confirm", key: "x", size: 1000 }).success).toBe(false);
  });
});
