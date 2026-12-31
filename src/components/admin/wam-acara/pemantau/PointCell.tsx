import { pointText, type ContentRow } from "@/lib/main-wam/admin/pemantau";
import css from "./pemantau.module.css";

/** What one piece of content earned, with whose points they are. */
export function PointCell({ row }: { row: ContentRow }) {
  if (row.practice) return <span className={css.none}>Latihan</span>;
  if (row.points === null) return <span className={css.none}>Per hari</span>;
  return <><span className={row.points ? css.earned : css.none}>{row.points ? pointText(row.points) : "0"}</span>{row.team && row.points ? <small>tim</small> : null}{row.bonus ? <small>syukur {pointText(row.bonus)}</small> : null}{row.held ? <small>ditahan {row.held.toLocaleString("id-ID")}</small> : null}</>;
}
