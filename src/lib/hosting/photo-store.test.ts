import { describe, expect, it } from "vitest";
import { guestPhotoAddress, guestPhotoKey, keyOfAddress, photoAddressesOf, removedPhotoKeys } from "./photo-store";

const VISIT = "aaaaaaaa-aaaa-4aaa-8aaa-000000000001";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-000000000002";
const ONE = "11111111-1111-4111-8111-111111111111.webp";
const TWO = "22222222-2222-4222-8222-222222222222.webp";

describe("where a visit's TV photos live", () => {
  it("gives a photo an address of the TV and a place in storage under its visit", () => {
    expect(guestPhotoAddress(VISIT, ONE)).toBe(`/api/tv/foto-tamu/${VISIT}/${ONE}`);
    expect(guestPhotoKey(VISIT, ONE)).toBe(`hosting/${VISIT}/${ONE}`);
  });

  it("answers no place for a name or a visit that is not a random id, so no path can be walked", () => {
    expect(guestPhotoKey(VISIT, "../x.webp")).toBeNull();
    expect(guestPhotoKey(VISIT, "foto.webp")).toBeNull();
    expect(guestPhotoKey(VISIT, ONE.replace(".webp", ".png"))).toBeNull();
    expect(guestPhotoKey("..", ONE)).toBeNull();
    expect(guestPhotoKey(`${VISIT}/..`, ONE)).toBeNull();
  });

  it("knows an address is this visit's own photo, and nothing else", () => {
    expect(keyOfAddress(guestPhotoAddress(VISIT, ONE), VISIT)).toBe(`hosting/${VISIT}/${ONE}`);
    expect(keyOfAddress(`${guestPhotoAddress(VISIT, ONE)}?v=2`, VISIT)).toBe(`hosting/${VISIT}/${ONE}`);
    // Another visit's photo, a picture of another place, and an address that is only a lookalike.
    expect(keyOfAddress(guestPhotoAddress(OTHER, ONE), VISIT)).toBeNull();
    expect(keyOfAddress("https://contoh.test/foto.jpg", VISIT)).toBeNull();
    expect(keyOfAddress("/api/tv/image/abc", VISIT)).toBeNull();
    expect(keyOfAddress(`/api/tv/foto-tamu/${VISIT}/`, VISIT)).toBeNull();
  });

  it("lists every picture of a TV setting: the background and the card photos", () => {
    expect(photoAddressesOf({ photo: "/a", photos: [{ src: "/b" }, { src: "" }, { src: "/c" }] })).toEqual(["/a", "/b", "/c"]);
    expect(photoAddressesOf(undefined)).toEqual([]);
    expect(photoAddressesOf({})).toEqual([]);
  });

  it("removes only the stored photos of this visit that a change leaves unused", () => {
    const one = guestPhotoAddress(VISIT, ONE), two = guestPhotoAddress(VISIT, TWO);
    expect(removedPhotoKeys([one, two], [two], VISIT)).toEqual([`hosting/${VISIT}/${ONE}`]);
    expect(removedPhotoKeys([one, two], [one, two], VISIT)).toEqual([]);
    expect(removedPhotoKeys([one, one], [], VISIT)).toEqual([`hosting/${VISIT}/${ONE}`]);
    // A photo of another visit, or one that is not ours, is never removed from here.
    expect(removedPhotoKeys([guestPhotoAddress(OTHER, ONE), "https://x.test/a.jpg", "/tv/kartu/siluet.png"], [], VISIT)).toEqual([]);
  });
});
