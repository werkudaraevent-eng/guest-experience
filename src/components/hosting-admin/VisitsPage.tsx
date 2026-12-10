"use client";

import { useCallback, useMemo, useState } from "react";
import { CalendarSearch } from "lucide-react";
import { FilterChips, PageHeader, Pill, SearchField } from "@/components/console";
import { Flash, type FlashMessage } from "@/components/hr-admin/Flash";
import { VISIT_FILTER_WORD, adminStatus, filterVisits, visitFilterCounts, type VisitFilter } from "@/lib/hosting/admin";
import { guestCounts } from "@/lib/hosting/visit";
import type { MealOption } from "@/lib/hosting/meals";
import { MINISITE_WORD, sayDay, sayTimes, type Visit } from "@/lib/hosting/visit";
import css from "./hosting-admin.module.css";
import { VisitSheet } from "./VisitSheet";

/**
 * Admin Hosting → Kunjungan (8 Dec 2026): every visit as one row, found by title, host, company or
 * guest name and filtered by upcoming, needs attention or finished. A row opens the side sheet with
 * all the detail, the guests, the GA message, the BEO and the history. Pattern Daftar.
 */
export function VisitsPage({ visits, today, gaGroup, meals, openId = null, initialFilter = "akan", real = false }: { visits: Visit[]; today: string; gaGroup: string; /** The meal options, for the meal's name (10 Dec 2026). */ meals?: readonly MealOption[]; openId?: string | null; initialFilter?: VisitFilter; real?: boolean }) {
  const [filter, setFilter] = useState<VisitFilter>(initialFilter);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(openId);
  const [message, setMessage] = useState<FlashMessage>(null);
  const clear = useCallback(() => setMessage(null), []);
  const counts = useMemo(() => visitFilterCounts(visits, today), [visits, today]);
  const shown = useMemo(() => filterVisits(visits, today, filter, query), [visits, today, filter, query]);
  const opened = open ? visits.find(visit => visit.id === open) ?? null : null;

  return <>
    <PageHeader title="Kunjungan" subtitle="Semua kunjungan ke kantor: detail, tamu, pesan untuk GA, BEO, dan riwayat. Buat kunjungan baru dari aplikasi Hosting." />
    <div className={css.toolbar}>
      <SearchField label="Cari kunjungan" placeholder="Cari judul, tamu, atau perusahaan" value={query} onChange={setQuery} />
      <FilterChips<VisitFilter> label="Saring kunjungan" value={filter} onChange={setFilter}
        chips={(Object.keys(VISIT_FILTER_WORD) as VisitFilter[]).map(value => ({ value, label: VISIT_FILTER_WORD[value], count: counts[value] }))} />
    </div>
    <Flash message={message} onClose={clear} />
    {shown.length === 0
      ? <div className={`${css.tableWrap} ${css.empty}`}><CalendarSearch size={32} aria-hidden /><p className={css.muted}>{query ? "Tidak ada kunjungan yang cocok dengan pencarian ini." : "Belum ada kunjungan di sini."}</p></div>
      : <div className={css.tableWrap}><table className={css.table}>
        <thead><tr><th scope="col">Kunjungan</th><th scope="col">Waktu</th><th scope="col">Tamu</th><th scope="col">Status</th><th scope="col">Halaman tamu</th></tr></thead>
        <tbody>{shown.map(visit => {
          const status = adminStatus(visit, today);
          const { total } = guestCounts(visit);
          return <tr key={visit.id} data-open={open === visit.id ? "" : undefined}>
            <td data-label="Kunjungan"><button type="button" className={css.openButton} onClick={() => setOpen(visit.id)} aria-label={`Buka ${visit.title}`}>
              <strong>{visit.title}</strong><span className={css.muted}>{visit.owner}{visit.company ? ` · ${visit.company}` : ""}</span></button></td>
            <td data-label="Waktu" className={css.num}>{sayDay(visit.date)} · {sayTimes(visit.time, visit.endTime)}</td>
            <td data-label="Tamu">{total === 0 ? "-" : `${total} ${visit.mode === "perusahaan" ? "perusahaan" : "orang"}`}</td>
            <td data-label="Status"><Pill tone={status.tone}>{status.word}</Pill></td>
            <td data-label="Halaman tamu">{MINISITE_WORD[visit.minisite]}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    {opened && <VisitSheet visit={opened} today={today} gaGroup={gaGroup} meals={meals} real={real} onClose={() => setOpen(null)} onSay={(text, problem) => setMessage({ tone: problem ? "error" : "success", text })} />}
  </>;
}
