import { describe, expect, it } from "vitest";
import { cariEntri } from "../tipe";
import { LAYAR_SAYA } from "./registri";

describe("registri area saya", () => {
  it("tiap entri punya frame desain dan bisa dicapai lewat path-nya sendiri", () => {
    for (const e of LAYAR_SAYA) {
      expect(e.frame, e.pola).toMatch(/^\d+$/);
      const path = e.contoh ?? e.pola;
      if (e.pola.includes(":")) expect(e.contoh, `contoh wajib untuk ${e.pola}`).toBeTruthy();
      for (const peran of e.peran) {
        const hasil = cariEntri(LAYAR_SAYA, path.split("/").filter(Boolean), peran);
        expect(hasil?.entri, `${path} (${peran})`).toBe(e);
      }
    }
  });

  it("tidak ada pola dan peran ganda", () => {
    const kunci = LAYAR_SAYA.flatMap((e) => e.peran.map((p) => `${e.pola}|${p}`));
    expect(kunci.filter((k, i) => kunci.indexOf(k) !== i)).toEqual([]);
  });
});
