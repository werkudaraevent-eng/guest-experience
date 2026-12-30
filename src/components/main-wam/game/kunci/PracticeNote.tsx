import { Banner } from "@/components/main-wam/ui";
import type { GameLock } from "@/lib/main-wam/kunci";
import css from "./kunci.module.css";

/** On top of a game while it is only a practice: whoever plays knows that nothing of it stays. */
export function PracticeNote({ lock }: { lock: Pick<GameLock, "practice"> }) {
  return lock.practice ? <div className={css.practice}><Banner tone="info" title="Latihan">Hasilnya dihapus sesudah latihan dan tidak masuk Klasemen.</Banner></div> : null;
}
