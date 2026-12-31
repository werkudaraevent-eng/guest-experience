import { describe, expect, it } from "vitest";
import { fillName, hasNameSlot, namedNote, namelessNote, withoutName } from "./name-slot";

describe("{nama} in a notification", () => {
  it("is filled for one person, however it was typed and whatever the name holds", () => {
    expect(fillName("{nama}, kumpul di lobi", "Rani")).toBe("Rani, kumpul di lobi");
    expect(fillName("Halo { Nama }! {name}, ayo", "A$&")).toBe("Halo A$&! A$&, ayo");
    expect(hasNameSlot("Tanpa nama")).toBe(false);
  });

  it("reads well for many people, and for a person whose name is not known", () => {
    expect(withoutName("{nama}, kumpul di lobi")).toBe("Kumpul di lobi");
    expect(withoutName("Halo {nama}, kumpul di lobi")).toBe("Halo, kumpul di lobi");
    expect(withoutName("Selamat pagi, {nama}!")).toBe("Selamat pagi!");
    expect(withoutName("Bus sudah siap. {nama}, segera naik.")).toBe("Bus sudah siap. Segera naik.");
    expect(withoutName("Kursi untuk {nama} di gerbong 2")).toBe("Kursi untuk di gerbong 2");
    expect(withoutName("{nama}")).toBe("");
    expect(withoutName("tetap apa adanya ")).toBe("tetap apa adanya ");
    expect(fillName("{nama}, kumpul", null)).toBe("Kumpul");
  });

  it("covers the title and the body together, and keeps the rest", () => {
    const note = { id: 1, title: "{nama}, kumpul", body: "Halo {nama}." };
    expect(namedNote(note, "Rani")).toEqual({ id: 1, title: "Rani, kumpul", body: "Halo Rani." });
    expect(namelessNote(note)).toEqual({ id: 1, title: "Kumpul", body: "Halo." });
  });
});
