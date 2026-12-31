import { Pill } from "@/components/console";
import { verdictTones, type ContentRow } from "@/lib/main-wam/admin/pemantau";
import { effectiveVerdict, postVerdictLabels } from "@/lib/main-wam/kualitas";
import css from "./pemantau.module.css";

/** What a post counts as: the panitia's word, else the AI's. Nothing for what is not judged at all (a comment, a proof). */
export function VerdictPill({ row }: { row: ContentRow }) {
  const verdict = effectiveVerdict(row.check);
  if (verdict) return <Pill tone={verdictTones[verdict]}>{postVerdictLabels[verdict]}</Pill>;
  return row.kind === "timeline" ? <span className={css.none}>Belum dinilai</span> : null;
}
