import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { TreeBoard, TreeLighting } from "@/components/pra-wam/tree/TreeLighting";
import { DEFAULT_GUIDE, DEFAULT_RULES, DEFAULT_SPOTS, drawSites, PLATES, sitePools, type DrawPerson, type Spot } from "@/lib/pra-wam/tree-lighting";
import base from "@/components/pra-wam/pra-wam.module.css";

export const dynamic = "force-dynamic";

/*
 * Prototype of Christmas Tree Lighting (3 Des 2026) with made-up people, without signing in: the
 * session page on a phone (?layar=hp, the default) and the office TV (?layar=tv); ?buka=1 after the
 * panitia press "Selesai memutar" (only the made-up people who spun, about 7 in 10, popping in);
 * ?hitung=1 the TV before that with "6 dari 10 sudah memutar" (the panitia's switch); ?tema=terang
 * for light; ?penuh=1 everyone has spun, ?penuh=2 with about 65 people (the busiest TV); ?kantor=bali the wheel of a made-up person at Kantor Bali (two symbols). The draw is
 * the real one (tree-lighting.ts).
 */
// The panitia's five Yogyakarta spots, two in Bali, Ruang CEO and Ruang MD (the same start as Admin Pra WAM).
const BASE_SPOTS: Spot[] = DEFAULT_SPOTS;
const BALI = ["Komang", "Putu", "Ketut", "Made", "Wayan", "Nyoman"];
const NAMES = ["Rani", "Bima", "Dewi", "Fajar", "Sari", "Tono", "Lina", "Agus", "Maya", "Rudi", "Nita", "Hadi", "Wulan", "Eko", "Putri", "Yoga", "Intan", "Dimas", "Ayu", "Bayu", "Citra", "Gilang", "Rina", "Joko", "Tari", "Andi", "Vina", "Reza", "Mega", "Fikri", "Laras", "Ilham", "Dina", "Rizky", "Sinta", "Galih", "Nadia", "Hendra", "Okta", "Bagas"];
const FEMALE = new Set(["Rani", "Dewi", "Sari", "Lina", "Maya", "Nita", "Wulan", "Putri", "Intan", "Ayu", "Citra", "Rina", "Tari", "Vina", "Mega", "Laras", "Dina", "Sinta", "Nadia", "Okta"]);
const PEOPLE: (DrawPerson & { name: string })[] = NAMES.map((name, index): DrawPerson & { name: string } => ({
  id: `p${index}`, name: `${name} Contoh`, gender: FEMALE.has(name) ? "P" : "L",
  // One made-up person the draw leaves out (DW).
  ...(index === 38 ? { category: "dw" } : {}),
})).concat(BALI.map((name, index): DrawPerson & { name: string } => ({ id: `b${index}`, name: `${name} Contoh`, gender: index % 2 ? "P" : "L", units: ["TEE"], ...(index === 5 ? { category: "dw" } : {}) })));

// ?penuh=2: about 65 made-up people in Yogyakarta, as many as the real event (about 9 a room).
const EXTRA: (DrawPerson & { name: string })[] = Array.from({ length: 26 }, (_, index) => ({ id: `x${index}`, name: `Peserta${index + 1} Contoh`, gender: index % 2 ? "P" : "L" }));

export default async function DevTreeLightingPage({ searchParams }: { searchParams: Promise<{ layar?: string; buka?: string; sedikit?: string; sepuluh?: string; tema?: string; hitung?: string; kantor?: string; penuh?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  // ?sepuluh=1: a tenth spot, to see the tenth symbol (the flower).
  const SPOTS: Spot[] = query.sepuluh ? [...BASE_SPOTS, { id: "taman", name: "Taman depan", capacity: 10 }] : BASE_SPOTS;
  const crowd = query.penuh === "2" ? [...PEOPLE, ...EXTRA] : PEOPLE;
  const pools = sitePools(crowd, DEFAULT_RULES);
  const pool = [...pools.jogja, ...pools.bali];
  const spotOf = drawSites(crowd, SPOTS, DEFAULT_RULES, 20261203);
  // Made-up people get a kartu tokoh figure (public/figur); a few a "photo" (initials here).
  const figures = (await readdir(join(process.cwd(), "public", "figur")).catch(() => [] as string[])).filter(file => file.endsWith(".webp")).sort();
  const image = (index: number) => (index % 5 === 4 || !figures.length ? null : `/figur/${figures[(index * 7) % figures.length]}`);
  // About 7 in 10 made-up people have spun the wheel.
  // ?sedikit=1: only a few have spun (the live TV: the other cards still wait).
  const spun = (at: number) => query.sedikit ? at % 9 === 0 : query.penuh ? true : (at * 7) % 10 < 7;
  const plates = SPOTS.map((spot, index) => {
    const group = pool.map((person, at) => ({ person, at })).filter(({ person }) => spotOf[person.id] === spot.id);
    return {
      plate: PLATES[index], spot: spot.name, size: group.length, spun: group.filter(({ at }) => spun(at)).length,
      members: group.filter(({ at }) => spun(at)).map(({ person, at }) => ({ name: person.name.split(" ")[0], image: image(at), key: person.id })),
    };
  });
  const me = query.kantor === "bali" ? pools.bali[0] : pool[0];
  // A person's wheel holds their own office's symbols only.
  const own = SPOTS.map((spot, index) => ({ spot, index })).filter(({ spot }) => (spot.site ?? "jogja") === (query.kantor === "bali" ? "bali" : "jogja"));
  const mine = own.findIndex(({ spot }) => spot.id === spotOf[me.id]);
  const team = pool.map((person, at) => ({ person, at })).filter(({ person }) => person.id !== me.id && spotOf[person.id] === spotOf[me.id]).map(({ person, at }) => ({ name: person.name.split(" ")[0], image: image(at) }));
  const theme = query.tema === "terang" ? "light" : "dark";
  if (query.layar === "tv") return <div data-wam-look="natal" data-wam-theme={theme}><div className={base.app}>
    <TreeBoard plates={plates.map(item => ({ ...item, spot: query.buka || item.members.length ? item.spot : null }))} revealed={!!query.buka} showCount={!!query.hitung} />
    <Snowfall tv apples />
  </div></div>;
  // The session's own page: full screen, no app menus, a back button to Beranda.
  return <div data-wam-look="natal" data-wam-theme={theme}><div className={base.app}>
    <TreeLighting plates={own.map(({ index }) => plates[index])} mine={mine} team={team} guide={DEFAULT_GUIDE} revealed={!!query.buka} storageKey={`dev-pohon-${query.kantor ?? "jogja"}-${query.buka ? "buka" : "awal"}`} backHref="#" />
    <Snowfall apples />
  </div></div>;
}
