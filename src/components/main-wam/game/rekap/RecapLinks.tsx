import { Images } from "lucide-react";
import { List, ListRow } from "@/components/main-wam/ui";
import { RECAP_CONTROL, RECAP_TITLES, type RecapGame } from "@/lib/main-wam/rekap";
import { mainWamPath } from "@/lib/routes";
import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { recapsOnPhones } from "@/lib/server/main-wam/rekap";
import css from "./rekap.module.css";

/** On top of a game's screen, open or locked: its recap, once it is told. */
export async function RecapLink({ game, context }: { game: RecapGame; context: MainWamContext }) {
  if (!(await recapsOnPhones(context)).has(game)) return null;
  return <div className={css.entry}><List><ListRow icon={<Images />} title="Rekap sudah ada" sub={`Lihat hasil kelompokmu di ${RECAP_TITLES[game]}`} href={mainWamPath.gameRecap(game)} /></List></div>;
}

/** On top of a game's control: every kelompok's result, and Umumkan rekap. */
export function RecapControlLink({ game }: { game: RecapGame }) {
  const photos = game === "night-bingo" || game === "wahana";
  return <div className={css.entry}><List><ListRow icon={<Images />} title="Hasil dan rekap" sub={`${photos ? "Hasil dan foto" : "Hasil"} tiap kelompok, lalu umumkan`} href={mainWamPath.gameResults(RECAP_CONTROL[game])} /></List></div>;
}
