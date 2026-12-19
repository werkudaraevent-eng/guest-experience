import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));

import { SEMUA_LAYAR_APP } from "..";
import { LAYAR_PERAN } from "./registri";

describe("registri area peran", () => {
  it("pola + peran layar peran tidak bentrok dengan layar mana pun, tiap entri punya frame", () => {
    const milikPeran = new Set(LAYAR_PERAN);
    const bentrok: string[] = [];
    for (const e of LAYAR_PERAN) {
      for (const lain of SEMUA_LAYAR_APP) {
        if (lain === e || (milikPeran.has(lain) && SEMUA_LAYAR_APP.indexOf(lain) > SEMUA_LAYAR_APP.indexOf(e))) continue;
        if (lain.pola === e.pola && lain.peran.some((p) => e.peran.includes(p))) bentrok.push(`${e.pola} (${e.frame} dan ${lain.frame})`);
      }
    }
    expect(bentrok).toEqual([]);
    expect(LAYAR_PERAN.every((e) => /^\d+$/.test(e.frame))).toBe(true);
  });
});
