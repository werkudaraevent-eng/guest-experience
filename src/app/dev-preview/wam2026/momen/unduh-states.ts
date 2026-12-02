import type { SaveMode } from "@/lib/main-wam/unduh/run";

/*
 * The states of Galeri's select mode and download sheet in the previews (keputusan 46), as plain data the server page can read: which
 * buttons the preview presses (DemoGallery, a client component, does the pressing) and how the fake fetch behaves.
 */

export type DemoStep = { click: string } | { tile: number } | { wait: number };
export type DemoLook = {
  /** Milliseconds a fake photo takes (default 90). */
  speed?: number;
  /** The first three tries of the second part's first photos fail (a retry then works). */
  fail?: boolean;
  /** Which way parts are saved (the iPhone's tap per part). */
  mode?: SaveMode;
  /** How many photos "select all" and "Unduh semua" find (the id list); null = what is on screen. */
  total?: number | null;
  /** Save the files for real (the browser's own download). */
  real?: boolean;
  /** How long the id list takes (ms). */
  delay?: number;
  steps?: DemoStep[];
};

/** Switches of a preview address: `?simpan=nyata` (save for real), `?lambat=1` (a second a photo), `?gagal=1` (a part fails once). */
export type DemoSwitches = { simpan?: string; lambat?: string; gagal?: string };

/** The states of Galeri's select mode and download sheet, by the second half of the address (`M05-<state>`, `F01-<state>`). */
export const UNDUH_STATES = ["pilih", "pilih-kosong", "pilih-satu", "menu", "tentang", "unduh", "unduh-selesai", "unduh-gagal", "unduh-ketuk", "unduh-batal", "unduh-memuat"] as const;
export type UnduhState = (typeof UNDUH_STATES)[number];

export function unduhLook(state: UnduhState, scope: "fotoku" | "album", switches: DemoSwitches = {}): DemoLook {
  const unduhAll = "Unduh semua";
  const base: DemoLook = { speed: switches.lambat ? 1000 : 90, real: switches.simpan === "nyata", fail: !!switches.gagal };
  const pick: DemoStep[] = [{ click: "Pilih" }, { tile: 0 }, { tile: 2 }, { tile: 3 }];
  switch (state) {
    case "pilih": return { ...base, steps: pick };
    case "pilih-kosong": return { ...base, steps: [{ click: "Pilih" }] };
    case "pilih-satu": return { ...base, steps: [{ click: "Pilih" }, { tile: 1 }] };
    case "menu": return { ...base, total: 247, steps: [...pick, { click: "Menu pilihan" }] };
    case "tentang": return { ...base, steps: [{ click: "Pilih" }, { click: "Tentang unduhan" }] };
    case "unduh": return { ...base, total: scope === "album" ? 124 : 247, steps: [{ click: unduhAll }] };
    case "unduh-selesai": return { ...base, speed: 4, total: scope === "album" ? 85 : 100, steps: [{ click: unduhAll }] };
    case "unduh-gagal": return { ...base, fail: true, total: 100, steps: [{ click: unduhAll }] };
    case "unduh-ketuk": return { ...base, mode: "ketuk", total: scope === "album" ? 124 : 100, speed: 6, steps: [{ click: unduhAll }] };
    case "unduh-batal": return { ...base, total: 247, steps: [{ click: unduhAll }, { wait: 1200 }, { click: "Batalkan" }] };
    case "unduh-memuat": return { ...base, total: 247, delay: 60_000, steps: [{ click: unduhAll }] };
  }
}
