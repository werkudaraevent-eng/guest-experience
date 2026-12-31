import { describe, expect, it } from "vitest";
import { venueRowSchema } from "../tempat";
import { sampleVenues } from "./sample-venues";
import { aliasesAfter, isHeld, isUploadedVenuePhoto, newVenueId, tidyVenue, venueContentSchema, venuePhotoKey, venueWithName, type VenueContent } from "./tempat";

const content = (index: number, over: Partial<VenueContent> = {}): VenueContent => {
  const { published, name, address, aliases, about, reason, facts, photos, sections } = sampleVenues()[index];
  return { published, name, address, aliases, about, reason, facts, photos, sections, ...over };
};
const firstProblem = (venue: VenueContent) => { const issue = venueContentSchema.safeParse(venue).error?.issues[0]; return issue && [issue.path.join("."), issue.message]; };

describe("what the editor may save", () => {
  it("is always readable for the participants' screens", () => {
    for (const index of [0, 1, 2]) {
      const saved = venueContentSchema.parse(content(index));
      expect(venueRowSchema.safeParse({ ...saved, id: "x-1", map_place_id: null }).success).toBe(true);
    }
  });
  it("names the field that is wrong, in words", () => {
    expect(firstProblem(content(0, { about: "  " }))).toEqual(["about", "Tulis deskripsinya."]);
    expect(firstProblem(content(0, { photos: [{ ...content(0).photos[0], caption: "" }] }))).toEqual(["photos.0.caption", "Tulis keterangan fotonya."]);
    expect(firstProblem(content(1, { sections: [{ id: "denah", title: "Denah", note: null, items: [], photos: [] }] }))).toEqual(["sections.0.items", "Isi minimal satu baris atau satu foto, atau hapus bagian ini."]);
  });
  it("allows a part with only photos (the floor plan)", () => {
    expect(firstProblem(content(1, { sections: [{ id: "denah", title: "Denah", note: null, items: [], photos: content(0).photos }] }))).toBeUndefined();
  });
  it("drops rows left empty, not rows half filled", () => {
    const tidy = tidyVenue(content(0, { aliases: ["", "Contoh"], facts: [{ label: "", value: " " }, { label: "Bawa", value: "" }] }));
    expect(tidy.aliases).toEqual(["Contoh"]);
    expect(tidy.facts).toEqual([{ label: "Bawa", value: "" }]);
  });
});

describe("names, photos and time", () => {
  it("keeps the old name so the Agenda still finds the place, once", () => {
    expect(aliasesAfter({ name: "Lama", aliases: ["A"] }, { name: "Baru", aliases: ["A"] })).toEqual(["A", "Lama"]);
    expect(aliasesAfter({ name: "Baru", aliases: ["A", "Lama"] }, { name: "lama", aliases: ["A", "Lama"] })).toEqual(["A", "Baru"]);
    expect(aliasesAfter({ name: "Sama", aliases: [] }, { name: "Sama", aliases: ["B", "b", "sama"] })).toEqual(["B"]);
  });
  it("makes a readable id that is free and never the upload address", () => {
    expect(newVenueId("Kafé  Contoh & Teman", [])).toBe("kafe-contoh-teman");
    expect(newVenueId("Contoh", ["contoh", "contoh-2"])).toBe("contoh-3");
    expect(newVenueId("Foto", [])).toBe("foto-2");
    expect(newVenueId("?", [])).toBe("tempat");
    expect(newVenueId("a".repeat(80), [])).toMatch(/^[a-z0-9-]{2,60}$/);
  });
  it("finds the place that already has a name, whatever the capitals", () => {
    expect(venueWithName(["Baru", "CONTOH"], sampleVenues())?.id).toBe("contoh");
    expect(venueWithName(["Contoh Baru"], sampleVenues())).toBeUndefined();
  });
  it("knows its own uploads from any other file", () => {
    expect(isUploadedVenuePhoto(venuePhotoKey("0b9f7c1e-1111-4222-8333-444455556666"))).toBe(true);
    for (const key of ["main-wam/tempat/../momen/x.jpg", "main-wam/momen/0b9f7c1e-1111-4222-8333-444455556666.jpg", "/wam/x.jpg"]) expect(isUploadedVenuePhoto(key)).toBe(false);
  });
  it("holds a photo until its moment", () => {
    const from = "2027-01-05T18:00:00+07:00";
    expect(isHeld({ from }, Date.parse("2027-01-05T10:59:59Z"))).toBe(true);
    expect(isHeld({ from }, Date.parse("2027-01-05T11:00:00Z"))).toBe(false);
    expect(isHeld({ from: null }, 0)).toBe(false);
  });
});
