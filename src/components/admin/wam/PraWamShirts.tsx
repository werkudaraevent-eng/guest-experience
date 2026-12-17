import { CheckCircle2, Download, Hourglass, Shirt } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ConsoleButtonLink, PageHeader, StatCard, StatRow, type Crumb } from "@/components/console";
import type { ShirtOverview, ShirtPerson, ShirtWindow } from "@/lib/pra-wam/shirt-size";
import { SHIRT_ADMIN_EXPORT } from "@/lib/routes";
import { ShirtWindowCard } from "./ShirtWindowCard";
import css from "./shirts-admin.module.css";

function Names({ label, people, empty, open }: { label: string; people: readonly ShirtPerson[]; empty: string; open?: boolean }) {
  return <details className={css.group} open={open ?? (people.length > 0 && people.length <= 12)}>
    <summary>{label} <b>{people.length}</b></summary>
    {people.length ? <ul className={css.names}>{people.map(person => <li key={person.id}><span>{person.name}</span>{person.department && <small>{person.department}</small>}</li>)}</ul> : <p className={css.empty}>{empty}</p>}
  </details>;
}

/**
 * Admin WAM → Ukuran kaos (17 Des 2026): how many shirts of each size to order, who has not chosen
 * yet, and everyone's size. People choose from the card on their Beranda, when the Pemilihan card above is open. The Excel file
 * has the same two views, the count per size and one row per person.
 */
export function PraWamShirts({ overview, window, nowIso, migration, crumbs = [], title = "Ukuran kaos", exportHref = SHIRT_ADMIN_EXPORT, windowUrl }: {
  overview: ShirtOverview; window: ShirtWindow; nowIso: string; migration: string; crumbs?: readonly Crumb[]; title?: string; exportHref?: string; windowUrl?: string;
}) {
  const { migrated, people, tally, total, chosen } = overview;
  const waiting = people.filter(person => person.size === null);
  const top = Math.max(1, ...tally.map(row => row.count));
  return <div className="stack">
    <PageHeader crumbs={crumbs} title={title}
      subtitle="Ukuran kaos yang dipilih peserta dari kartu di Beranda mereka. Pakai angka per ukuran untuk pesanan."
      actions={<ConsoleButtonLink href={exportHref} icon={<Download size={18} aria-hidden />}>Unduh Excel</ConsoleButtonLink>} />
    {!migrated && <Notice tone="warning">Ukuran kaos menunggu migrasi {migration}. Sampai saat itu belum ada yang bisa memilih.</Notice>}
    <ShirtWindowCard initial={window} nowIso={nowIso} url={windowUrl} />
    <StatRow label="Pilihan ukuran kaos dari semua akun aktif">
      <StatCard label="Sudah memilih" value={chosen} note={`dari ${total} orang`} tone="ok" icon={<CheckCircle2 size={18} />} />
      <StatCard label="Belum memilih" value={total - chosen} tone={total - chosen ? "warn" : undefined} icon={<Hourglass size={18} />} />
      <StatCard label="Semua orang" value={total} note="akun aktif" icon={<Shirt size={18} />} />
    </StatRow>
    <Card title="Jumlah per ukuran" headingLevel={2}>
      <table className={css.tally}>
        <caption className="sr-only">Jumlah kaos per ukuran</caption>
        <thead><tr><th scope="col">Ukuran</th><th scope="col">Jumlah</th><th scope="col"><span className="sr-only">Perbandingan</span></th></tr></thead>
        <tbody>
          {tally.map(row => <tr key={row.size}>
            <th scope="row">{row.size}</th>
            <td>{row.count}</td>
            <td aria-hidden><span className={css.bar}><span style={{ width: `${(row.count / top) * 100}%` }} /></span></td>
          </tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Dipesan</th><td>{chosen}</td><td /></tr></tfoot>
      </table>
    </Card>
    <Card title="Siapa memilih apa" headingLevel={2}>
      <Names label="Belum memilih" people={waiting} empty="Semua sudah memilih." open={waiting.length > 0 && waiting.length <= 12} />
      {tally.filter(row => row.count > 0).map(row => <Names key={row.size} label={`Ukuran ${row.size}`} people={people.filter(person => person.size === row.size)} empty="" open={false} />)}
    </Card>
  </div>;
}
