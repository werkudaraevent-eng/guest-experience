import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { Snowfall } from "@/components/pra-wam/season/Snowfall";
import { TreeBoard, TreeLighting } from "@/components/pra-wam/tree/TreeLighting";
import { DEFAULT_SPOTS, drawGroups, drawPool, PLATES, type DrawPerson, type Spot } from "@/lib/pra-wam/tree-lighting";
import base from "@/components/pra-wam/pra-wam.module.css";

export const dynamic = "force-dynamic";

/*
 * Prototype of Christmas Tree Lighting (3 Des 2026) with made-up people, without signing in: the
 * session page on a phone (?layar=hp, the default) and the office TV (?layar=tv); ?buka=1 after the
 * panitia press "Selesai memutar" (only the made-up people who spun, about 7 in 10, popping in);
 * ?hitung=1 the TV before that with "6 dari 10 sudah memutar" (the panitia's switch); ?tema=terang
 * for light. The draw is the real one (tree-lighting.ts).
 */
// The panitia's six spots (the same start as Admin Pra WAM).
const SPOTS: Spot[] = DEFAULT_SPOTS;
const NAMES = ["Rani", "Bima", "Dewi", "Fajar", "Sari", "Tono", "Lina", "Agus", "Maya", "Rudi", "Nita", "Hadi", "Wulan", "Eko", "Putri", "Yoga", "Intan", "Dimas", "Ayu", "Bayu", "Citra", "Gilang", "Rina", "Joko", "Tari", "Andi", "Vina", "Reza", "Mega", "Fikri", "Laras", "Ilham", "Dina", "Rizky", "Sinta", "Galih", "Nadia", "Hendra", "Okta", "Bagas"];
const FEMALE = new Set(["Rani", "Dewi", "Sari", "Lina", "Maya", "Nita", "Wulan", "Putri", "Intan", "Ayu", "Citra", "Rina", "Tari", "Vina", "Mega", "Laras", "Dina", "Sinta", "Nadia", "Okta"]);
const PEOPLE: (DrawPerson & { name: string })[] = NAMES.map((name, index) => ({
  id: `p${index}`, name: `${name} Contoh`, gender: FEMALE.has(name) ? "P" : "L",
  // Two made-up people the draw leaves out: one DW, one at Takshaka (TEE).
  ...(index === 38 ? { category: "dw" } : index === 39 ? { units: ["TEE"] } : {}),
}));

export default async function DevTreeLightingPage({ searchParams }: { searchParams: Promise<{ layar?: string; buka?: string; tema?: string; hitung?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const pool = drawPool(PEOPLE);
  const { spotOf, stats } = drawGroups(pool, SPOTS, 20261203);
  // Made-up people get a kartu tokoh figure (public/figur); a few a "photo" (initials here).
  const figures = (await readdir(join(process.cwd(), "public", "figur")).catch(() => [] as string[])).filter(file => file.endsWith(".webp")).sort();
  const image = (index: number) => (index % 5 === 4 || !figures.length ? null : `/figur/${figures[(index * 7) % figures.length]}`);
  // About 7 in 10 made-up people have spun the wheel.
  const spun = (at: number) => (at * 7) % 10 < 7;
  const plates = SPOTS.map((spot, index) => {
    const group = pool.map((person, at) => ({ person, at })).filter(({ person }) => spotOf[person.id] === spot.id);
    return {
      plate: PLATES[index], spot: spot.name, size: stats[index].size, spun: group.filter(({ at }) => spun(at)).length,
      members: group.filter(({ at }) => spun(at)).map(({ person, at }) => ({ name: person.name.split(" ")[0], image: image(at), key: person.id })),
    };
  });
  const me = pool[0];
  const mine = SPOTS.findIndex(spot => spot.id === spotOf[me.id]);
  const team = pool.map((person, at) => ({ person, at })).filter(({ person }) => person.id !== me.id && spotOf[person.id] === spotOf[me.id]).map(({ person, at }) => ({ name: person.name.split(" ")[0], image: image(at) }));
  const theme = query.tema === "terang" ? "light" : "dark";
  if (query.layar === "tv") return <div data-wam-look="natal" data-wam-theme={theme}><div className={base.app}>
    <TreeBoard plates={plates} revealed={!!query.buka} showCount={!!query.hitung} />
    <Snowfall tv apples />
  </div></div>;
  // The session's own page: full screen, no app menus, a back button to Beranda.
  return <div data-wam-look="natal" data-wam-theme={theme}><div className={base.app}>
    <TreeLighting plates={plates} mine={mine} team={team} revealed={!!query.buka} storageKey={`dev-pohon-${query.buka ? "buka" : "awal"}`} backHref="#" />
    <Snowfall apples />
  </div></div>;
}
