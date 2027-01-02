import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Which panitia tool is open to whom, for every page and API under /kelola: "lapangan" (every Navigator WAM and
 * Panitia WAM) or "kelola" (Panitia WAM only). A new file has to be put on one of the two lists here, so a tool of
 * the panitia never reaches the interns by a copied line. What the two actions mean: src/lib/main-wam/access.test.ts.
 */

const API = "src/app/api/wam/acara/kelola/";
const PAGE = "src/app/wam/acara/(app)/kelola/";
const FIELD = [
  "gts/route.ts", "vote/route.ts", "karaoke/route.ts", "wahana/route.ts", "bingo/route.ts", "bingo/[id]/route.ts", "bingo/[id]/foto/route.ts", "foto-bebas/[tempat]/route.ts",
  "misi/route.ts", "misi/[id]/route.ts", "misi/[id]/foto/route.ts", "moderasi/route.ts", "moderasi/[id]/route.ts", "moderasi/komentar/[id]/route.ts", "lapangan/route.ts", "olympics/route.ts", "olympics/pool/route.ts", "olympics/skor/route.ts",
  "galeri/route.ts", "galeri/unggah/route.ts", "galeri/simpan/route.ts", "galeri/foto/[id]/route.ts", "galeri/page.tsx", "ai-lab/route.ts", "ai-lab/berkas/route.ts", "game/ai-lab/page.tsx",
  "page.tsx", "moderasi/page.tsx", "game/gts/page.tsx", "game/vote/page.tsx", "game/karaoke/page.tsx", "game/wahana/page.tsx", "game/bingo/page.tsx", "game/misi/page.tsx", "game/olympics/page.tsx", "game/olympics/[cabang]/page.tsx",
  "game/[game]/hasil/page.tsx", "game/olympics/hasil/page.tsx", "rekap/[game]/route.ts",
];
/** Its own gate, with its own test: the interns helped fill in Jejak karbon before this. */
const OWN = ["karbon/page.tsx"];

const files = [API, PAGE].flatMap(root => readdirSync(root, { recursive: true, encoding: "utf8" }).filter(file => /(^|\/)(route\.ts|page\.tsx)$/.test(file)).map(file => ({ file, text: readFileSync(root + file, "utf8") })));
const gates = (text: string) => new Set([...text.matchAll(/require\w+\((?:[^()"]*,\s*)?"(kelola|lapangan)"|(?:mainWamCan|apiOnlyFor)\([^"\n]*"(kelola|lapangan)"/g)].map(match => match[1] ?? match[2]));

describe("every tool under /kelola", () => {
  it("names one gate, and the interns' list is exactly the field tools", () => {
    expect(files.length).toBeGreaterThan(40);
    const field: string[] = [];
    for (const { file, text } of files) {
      if (OWN.includes(file)) continue;
      const found = gates(text);
      expect([...found], file).toHaveLength(1);
      if (found.has("lapangan")) field.push(file);
    }
    expect(field.sort()).toEqual([...FIELD].sort());
  });
});
