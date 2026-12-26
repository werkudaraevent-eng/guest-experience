import { MAIN_WAM_PATH } from "@/lib/routes";

/*
 * Navigator WAM (23 Dec 2026): the pages a Navigator never sees, because they hold the game, the kelompok, the points or
 * the awards (src/lib/main-wam/navigator.ts). requireMainWamPage sends a Navigator from any of them to Beranda; everyone
 * else is untouched. Paths are below MAIN_WAM_PATH, as every page names itself to the gate (`here`).
 */
const CLOSED = ["misi", "klasemen", "saya/kelompok", "saya/poin", "game", "kuis", "awarding", "award-night", "wrapped", "intern"];

/** The quiz's control (kuis/{id}/kendali) keeps its own gate: the MC or Admin WAM, whoever they are. */
const quizControl = /^kuis\/[^/]+\/kendali$/;

/** A game's big screen on a phone: counts only, and the panitia's game controls link to it. */
const liveView = /^game\/[^/]+\/live$/;

/** True when `here` (a /wam2026 address, a query or hash allowed) is a page closed to a Navigator. `committee`: one who is on Panitia WAM too (owner, 26 Dec 2026). */
export function closedToNavigator(here: string, committee = false): boolean {
  const path = here.split(/[?#]/)[0].replace(/\/+$/, "");
  if (!path.startsWith(`${MAIN_WAM_PATH}/`)) return false;
  const rest = path.slice(MAIN_WAM_PATH.length + 1);
  if (quizControl.test(rest) || (committee && liveView.test(rest))) return false;
  return CLOSED.some(page => rest === page || rest.startsWith(`${page}/`));
}
