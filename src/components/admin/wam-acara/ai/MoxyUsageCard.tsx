import { costText, MOXY_USAGE_DAYS, usageDayText, type MoxyDay, type MoxyUsage } from "@/lib/main-wam/admin/moxy-usage";
import { MOXY_NAME } from "@/lib/main-wam/tanya";
import shared from "../game/game-admin.module.css";
import css from "./moxy-usage.module.css";

/** Days shown before "Hari sebelumnya". */
const RECENT = 7;
const count = new Intl.NumberFormat("id-ID");

/** "Pemakaian Moxy": how often Moxy is asked, by how many people, what went unanswered, and the estimated cost. `usage` null: it could not be read. */
export function MoxyUsageCard({ usage }: { usage: MoxyUsage | null }) {
  return (
    <section className={shared.card} aria-labelledby="pemakaian-moxy">
      <div>
        <h2 id="pemakaian-moxy" className={shared.cardTitle}>Pemakaian {MOXY_NAME}</h2>
        <p className={shared.cardSub}>{MOXY_USAGE_DAYS} hari terakhir. Isi pertanyaan, jawaban, dan nama penanya tidak disimpan.</p>
      </div>
      <Body usage={usage} />
    </section>
  );
}

function Body({ usage }: { usage: MoxyUsage | null }) {
  if (!usage) return <p className={shared.errorNote} role="status">Angka pemakaian tidak bisa dibaca sekarang. Muat ulang halaman ini.</p>;
  if (!usage.migrated) return <p className={shared.cardSub}>Menunggu SQL 202612300020 dijalankan. Sebelum itu pertanyaan belum dihitung, tetapi {MOXY_NAME} tetap menjawab.</p>;
  if (!usage.questions) return <p className={shared.cardSub}>Belum ada pertanyaan yang tercatat.</p>;
  const older = usage.days.slice(RECENT);
  return <>
    <dl className={css.figures}>
      <div><dt>Pertanyaan</dt><dd>{count.format(usage.questions)}</dd></div>
      <div><dt>Orang yang bertanya</dt><dd>{count.format(usage.people)}</dd></div>
      <div><dt>Gagal dijawab</dt><dd>{count.format(usage.failed)}</dd></div>
      <div><dt>Perkiraan biaya</dt><dd>{costText(usage.cost, usage.unpriced.length > 0)}</dd></div>
    </dl>
    <Days days={usage.days.slice(0, RECENT)} />
    {older.length > 0 && <details className={shared.more}>
      <summary>Hari sebelumnya ({older.length})</summary>
      <Days days={older} />
    </details>}
    <p className={shared.cardSub}>
      Biaya dihitung dari jumlah token dan harga resmi model, hanya untuk {MOXY_NAME}. Pemeriksa foto dan AI lain tidak termasuk. Jawaban yang terputus di tengah bisa tetap ditagih, jadi tagihan sebenarnya ada di dasbor penyedia AI.
      {usage.unpriced.length > 0 && ` Harga ${usage.unpriced.join(", ")} belum ada di aplikasi, jadi pemakaiannya belum masuk perkiraan biaya.`}
    </p>
  </>;
}

function Days({ days }: { days: MoxyDay[] }) {
  return (
    <table className={css.days}>
      <thead><tr><th scope="col">Hari</th><th scope="col">Pertanyaan</th><th scope="col">Orang</th><th scope="col">Gagal</th><th scope="col">Perkiraan biaya</th></tr></thead>
      <tbody>
        {days.map(day => (
          <tr key={day.day}>
            <th scope="row">{usageDayText(day.day)}</th>
            <td data-label="pertanyaan">{count.format(day.questions)}</td>
            <td data-label="orang">{count.format(day.people)}</td>
            <td data-label="gagal">{count.format(day.failed)}</td>
            <td>{costText(day.cost, day.unpriced)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
