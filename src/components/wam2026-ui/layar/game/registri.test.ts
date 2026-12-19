import { describe, expect, it } from "vitest";
import { cariEntri } from "../tipe";
import { LAYAR_GAME } from "./registri";

describe("registri area game", () => {
  it("frame unik dan pola unik per peran", () => {
    const frame = LAYAR_GAME.map((e) => e.frame);
    expect(new Set(frame).size).toBe(frame.length);
    const kunci = LAYAR_GAME.flatMap((e) => e.peran.map((p) => `${p} ${e.pola}`));
    expect(new Set(kunci).size).toBe(kunci.length);
  });

  it("contoh tiap entri membuka entri itu sendiri", () => {
    for (const e of LAYAR_GAME) {
      const path = e.contoh ?? e.pola;
      expect(path.includes(":"), `${e.frame} butuh contoh`).toBe(false);
      const hasil = cariEntri(LAYAR_GAME, path.split("/").filter(Boolean), e.peran[0]);
      expect(hasil?.entri.frame, `${path}`).toBe(e.frame);
    }
  });

  it("semua frame peserta yang ditugaskan terdaftar", () => {
    const wajib = [
      "73732", "74537", "74604", "73903", "74421", "103498", "73975", "104736", "104781", "103843", "103964", "104149", "103575", "90754", "90773", "90799", "74038", "74075", "74107", "74141", "74354",
      "77181", "112455", "76357", "76647", "76869", "76892", "76948", "76815", "76983", "76701", "76756", "77070", "114471",
      "75080", "75181", "75283", "75352", "75416", "75541", "109196", "109265", "108811", "108913", "109316", "109363", "109433",
      "78637", "116488", "77747", "116941", "116859", "78014", "78078", "78578", "78307", "117353", "78340", "117464", "78259", "78153", "78210",
      "16653", "16449", "16502", "16552", "16598", "16644", "16826", "16648",
    ];
    const ada = new Set(LAYAR_GAME.map((e) => e.frame));
    expect(wajib.filter((f) => !ada.has(f))).toEqual([]);
  });
});
