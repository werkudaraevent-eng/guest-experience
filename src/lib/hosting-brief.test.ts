import { expect, it } from "vitest";
import { briefGroups, emptyBrief, hostingBriefSchema, mealPlace, readBrief, withGuestCount } from "./hosting-brief";

it("reads a brief saved before 3 Dec 2026 (one guest) as a list of one", () => {
  const brief = readBrief({ guest_name: "Budi Hartono", guest_preferred: "Pak Budi", guest_position: "Direktur", meals: ["lunch"] });
  expect(brief.guests).toEqual([{ name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur", phone: "" }]);
  expect(brief.meals).toEqual(["lunch"]);
  expect("guest_name" in brief).toBe(false);
});

it("keeps a WhatsApp number as 628…, and drops one that is not an Indonesian mobile number", () => {
  const brief = hostingBriefSchema.parse({ guests: [{ name: "A", phone: "0812 3456 7890" }, { name: "B", phone: "12345" }] });
  expect(brief.guests.map(guest => guest.phone)).toEqual(["6281234567890", ""]);
});

it("an unknown meal from a later version does not wipe the brief", () => {
  const brief = readBrief({ guests: [{ name: "Sari" }], meals: ["lunch", "brunch"], meal_places: ["Vasuki", 3] });
  expect(brief.guests[0].name).toBe("Sari");
  expect(brief.meals).toEqual(["lunch"]);
  expect(brief.meal_places).toEqual(["Vasuki"]);
});

it("reads the first version's fixed place as the place's name", () => {
  expect(readBrief({ meal_place: "pantry" }).meal_places).toEqual(["Pantry"]);
  expect(readBrief({ meal_place: "outside", meal_place_other: "Bale Raos" }).meal_places).toEqual(["Bale Raos"]);
  expect(readBrief({ meal_place: "other", meal_place_other: "" }).meal_places).toEqual([]);
});

it("resizes the party between 1 and 10, keeping what was typed", () => {
  const two = withGuestCount({ ...emptyBrief(), guests: [{ name: "A", preferred: "", position: "", phone: "" }] }, 2);
  expect(two.guests.map(guest => guest.name)).toEqual(["A", ""]);
  expect(withGuestCount(two, 0).guests).toHaveLength(1);
  expect(withGuestCount(two, 40).guests).toHaveLength(10);
});

it("prints every named guest with position, and the place to eat", () => {
  const brief = { ...emptyBrief(), guests: [{ name: "A", preferred: "Pak A", position: "CEO", phone: "" }, { name: "", preferred: "", position: "", phone: "" }], meal_places: ["Vasuki", "Rooftop"] };
  const [guests, , hospitality] = briefGroups(brief, "1 orang");
  expect(guests.rows[0]).toEqual(["Tamu", "A (panggil “Pak A”) · CEO"]);
  expect(hospitality.rows).toContainEqual(["Lokasi makan", "Vasuki, Rooftop"]);
  expect(mealPlace({ ...brief, meal_places: [] })).toBe("");
});
