import type { TvRank } from "@/lib/pra-wam/tv-rank";

/* Made-up ranking for the TV's layout checks (/dev-preview/tv/peringkat): no names of real people, no database. */

const NAMES = ["Ayu", "Bima", "Citra", "Dimas", "Eka", "Fajar", "Gita", "Hana", "Indra", "Joko", "Kirana", "Laras", "Mira", "Nadia", "Oka", "Putri", "Rani", "Satria", "Tari", "Wulan"];
const INITIALS = "ABDHKMPRSTW";
const DEPARTMENTS = ["SM", "CoE", "BAS", "OPS", "HR", "FIN", "TEE", "CRE"];

/** `count` people ranked by points, the best first; equal points share a place (1, 2, 2, 4). */
export function sampleRank(count = 40): TvRank {
  const points = (index: number) => (index < 7 ? [6200, 5800, 5400, 4900, 4400, 3900, 3650][index] : Math.max(200, index === 10 ? 3380 : 3560 - (index - 7) * 90));
  let rank = 0;
  const rows = Array.from({ length: Math.max(0, count) }, (_, index) => {
    const own = points(index);
    if (index === 0 || own !== points(index - 1)) rank = index + 1;
    return { rank, name: `${NAMES[(index * 7 + 3) % NAMES.length]} ${INITIALS[(index * 5) % INITIALS.length]}.`, department: DEPARTMENTS[(index * 3) % DEPARTMENTS.length], points: own };
  });
  return { kicker: "WAM 2027", title: "Peringkat peserta", rows };
}
