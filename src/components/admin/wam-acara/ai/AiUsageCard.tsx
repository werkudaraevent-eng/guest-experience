import { AI_USAGE_DAYS, costText, usageDayText, type AiUsage, type AiUsageCount } from "@/lib/main-wam/admin/ai-usage";
import { MOXY_NAME } from "@/lib/main-wam/tanya";
import shared from "../game/game-admin.module.css";
import css from "./ai-usage.module.css";

/** Days shown before "Hari sebelumnya". */
const RECENT = 7;
const count = new Intl.NumberFormat("id-ID");

/** "Pemakaian AI": how often each task asks the AI, what went unanswered, and the estimated cost. `usage` null: it could not be read. */
export function AiUsageCard({ usage }: { usage: AiUsage | null }) {
  return (
    <section className={shared.card} aria-labelledby="pemakaian-ai">
      <div>
        <h2 id="pemakaian-ai" className={shared.cardTitle}>Pemakaian AI</h2>
        <p className={shared.cardSub}>{AI_USAGE_DAYS} hari terakhir. Isi pertanyaan, jawaban, foto, caption, dan nama orang tidak disimpan.</p>
      </div>
      <Body usage={usage} />
    </section>
  );
}

function Body({ usage }: { usage: AiUsage | null }) {
  if (!usage) return <p className={shared.errorNote} role="status">Angka pemakaian tidak bisa dibaca sekarang. Muat ulang halaman ini.</p>;
  if (!usage.migrated) return <p className={shared.cardSub}>Menunggu SQL 202612310060 dijalankan. Sebelum itu pemakaian belum dihitung, tetapi semua tugas AI tetap berjalan.</p>;
  if (!usage.calls) return <p className={shared.cardSub}>Belum ada pemakaian yang tercatat.</p>;
  const day = (item: AiUsage["days"][number]) => ({ ...item, key: item.day, label: usageDayText(item.day) });
  const older = usage.days.slice(RECENT);
  return <>
    <dl className={css.figures}>
      <div><dt>Panggilan AI</dt><dd>{count.format(usage.calls)}</dd></div>
      <div><dt>Gagal dijawab</dt><dd>{count.format(usage.failed)}</dd></div>
      <div><dt>Perkiraan biaya</dt><dd>{costText(usage.cost, usage.unpriced)}</dd></div>
      <div><dt>Orang yang bertanya ke {MOXY_NAME}</dt><dd>{count.format(usage.people)}</dd></div>
    </dl>
    <Counts head="Tugas" rows={usage.tasks.map(item => ({ ...item, key: item.task }))} />
    <Counts head="Hari" rows={usage.days.slice(0, RECENT).map(day)} />
    {older.length > 0 && <details className={shared.more}>
      <summary>Hari sebelumnya ({older.length})</summary>
      <Counts head="Hari" rows={older.map(day)} />
    </details>}
    <p className={shared.cardSub}>
      Biaya dihitung dari jumlah token dan harga resmi model. Jawaban yang terputus di tengah bisa tetap ditagih, jadi tagihan sebenarnya ada di dasbor penyedia AI.
      {usage.models.length > 0 && ` Harga ${usage.models.join(", ")} belum ada di aplikasi, jadi pemakaiannya belum masuk perkiraan biaya.`}
    </p>
  </>;
}

function Counts({ head, rows }: { head: string; rows: (AiUsageCount & { key: string; label: string })[] }) {
  return (
    <table className={css.counts}>
      <thead><tr><th scope="col">{head}</th><th scope="col">Panggilan</th><th scope="col">Gagal</th><th scope="col">Perkiraan biaya</th></tr></thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.key}>
            <th scope="row">{row.label}</th>
            <td data-label="panggilan">{count.format(row.calls)}</td>
            <td data-label="gagal">{count.format(row.failed)}</td>
            <td>{costText(row.cost, row.unpriced)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
