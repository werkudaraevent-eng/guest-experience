import type { TvRank } from "@/lib/pra-wam/tv-rank";

/* Made-up ranking for the TV's layout checks (/dev-preview/tv/peringkat): no names or photos of real people, no database. */

const NAMES = ["Ayu", "Bima", "Citra", "Dimas", "Eka", "Fajar", "Gita", "Hana", "Indra", "Joko", "Kirana", "Laras", "Mira", "Nadia", "Oka", "Putri", "Rani", "Satria", "Tari", "Wulan"];
const INITIALS = "ABDHKMPRSTW";
const DEPARTMENTS = ["SM", "CoE", "BAS", "OPS", "HR", "FIN", "TEE", "CRE"];
const SKIN = ["#E8B894", "#D49A71", "#B97C55", "#F0C9A8", "#9B6641"];
const HAIR = ["#1B1B1F", "#2B1D16", "#4A2F1D", "#14161C"];
const BACK = ["#2F6FEB", "#0D9488", "#EA580C", "#DB2777", "#7C3AED", "#15803D"];

/** A drawn head and shoulders, as a picture address: stands in for a profile photo. */
export function samplePortrait(seed: number): string {
  const skin = SKIN[seed % SKIN.length], hair = HAIR[(seed * 3) % HAIR.length], back = BACK[(seed * 5) % BACK.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><rect width="320" height="320" fill="${back}"/><rect y="170" width="320" height="150" fill="rgba(0,0,0,.12)"/><ellipse cx="160" cy="330" rx="118" ry="104" fill="${seed % 2 ? "#F4F6FA" : "#1F2937"}"/><rect x="138" y="190" width="44" height="48" rx="18" fill="${skin}"/><ellipse cx="160" cy="150" rx="58" ry="68" fill="${skin}"/><path d="M96 138c0-48 28-76 64-76s64 28 64 76c-14-24-34-34-64-34s-50 10-64 34z" fill="${hair}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** `count` people ranked by points, the best first; equal points share a place (1, 2, 3 …, 10, 10, 12). Most have a photo, some only their initials. */
export function sampleRank(count = 40): TvRank {
  const points = (index: number) => (index < 7 ? [6200, 5800, 5400, 4900, 4400, 3900, 3650][index] : Math.max(200, index === 10 ? 3380 : 3560 - (index - 7) * 90));
  let rank = 0;
  const rows = Array.from({ length: Math.max(0, count) }, (_, index) => {
    const own = points(index);
    if (index === 0 || own !== points(index - 1)) rank = index + 1;
    return {
      rank, name: `${NAMES[(index * 7 + 3) % NAMES.length]} ${INITIALS[(index * 5) % INITIALS.length]}.`, department: DEPARTMENTS[(index * 3) % DEPARTMENTS.length], points: own,
      photo: index % 4 === 3 ? null : samplePortrait(index + 1),
    };
  });
  return {
    title: "Peringkat", race: "Balapan Desember", left: "Sisa 29 hari", prize: "Voucher belanja Rp1.000.000", rows,
    champion: { name: "Wulan R.", department: "SM", points: 7480, photo: samplePortrait(41), month: "November" },
  };
}
