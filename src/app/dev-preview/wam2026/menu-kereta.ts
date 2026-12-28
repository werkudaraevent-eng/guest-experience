import type { ChoiceResult, ChoiceView } from "@/lib/main-wam/pilihan";

/* The menu on the train for the previews (dev only): the real menus, made-up people. */

export const MENU = {
  berangkat: { id: "00000000-0000-4000-8220-000000000001", title: "Menu kereta berangkat", body: "Untuk makan siang di kereta Malioboro, Selasa, 5 Januari.", closesAt: "2027-01-03T18:00:00+07:00", reached: 56,
    menu: [["Nasi Campur Ayam", "nasi-campur-ayam"], ["Nasi Campur Daging Bali", "nasi-campur-daging-bali"]] },
  pulang: { id: "00000000-0000-4000-8220-000000000002", title: "Menu kereta pulang", body: "Untuk makan malam di kereta Malabar, Jumat, 8 Januari. Semua dari Sego Tempong Cak Uut, dan sambal tempongnya pedas.", closesAt: "2027-01-06T18:00:00+07:00", reached: 55,
    menu: [["Sego Tempong Paru Balado", "cakuut-paru-balado"], ["Sego Tempong Tuna", "cakuut-tuna"], ["Sego Tempong Cumi Hitam", "cakuut-cumi-hitam"], ["Sego Tempong Ayam Goreng", "cakuut-ayam-goreng"],
      ["Sego Tempong Ndog Cit", "cakuut-ndog-cit"], ["Sego Tempong Ayam Ndog Cit", "cakuut-ayam-ndog-cit"], ["Sego Tempong Ayam Kampung Ndog Cit", "cakuut-ayam-kampung-ndog-cit"], ["Sego Tempong Ayam Kampung", "cakuut-ayam-kampung"],
      ["Sego Tempong Jeroan Sapi", "cakuut-jeroan-sapi"], ["Sego Tempong Udang Sunduk", "cakuut-udang-sunduk"], ["Sego Tempong Lele", "cakuut-lele"], ["Sego Lodeh Tewel Komplit", "cakuut-lodeh-tewel"]] },
} as const;

export type Way = keyof typeof MENU;

export function menuOf(way: Way, picked: number | null): ChoiceView {
  const { menu, ...rest } = MENU[way];
  return {
    ...rest, mode: "satu", maxPicks: 1, closed: false, allTaken: false, answeredAt: picked === null ? null : "2026-12-30T10:05:00+07:00", answered: picked === null ? 0 : 1,
    options: menu.map(([label, photo], index) => ({ id: `00000000-0000-4000-8221-0000000000${10 + index}`, label, detail: "", stock: null, taken: index === picked ? 1 : 0, left: null, full: false, mine: index === picked, image: `/wam/makan/${photo}.webp` })),
  };
}

/** The menu on the train as the panitia see it: made-up names, two people waiting. */
export function resultOf(way: Way, over: Partial<ChoiceResult> = {}): ChoiceResult {
  const { id, title, mode, maxPicks, closesAt, closed, options } = menuOf(way, null);
  return {
    id, title, mode, maxPicks, closesAt, closed, createdAt: "2026-12-29T09:00:00+07:00", by: null, audience: `Penumpang kereta ${way}`, reached: 4, answered: 2, total: null, active: true, forAll: true, testing: false, editable: true,
    options: options.map((option, index) => ({ ...option, mine: false as const, taken: index < 2 ? 1 : 0, people: index < 2 ? [{ id: `p${index}`, name: ["Rani Contoh", "Bima Contoh"][index], department: ["CoE", "Finance"][index] }] : [] })),
    waiting: [{ id: "p8", name: "Citra Contoh", department: "HR" }, { id: "p9", name: "Dodi Contoh", department: "GA" }], ...over,
  };
}
