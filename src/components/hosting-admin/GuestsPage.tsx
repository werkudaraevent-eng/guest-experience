"use client";

import { useMemo, useState } from "react";
import { UserSearch } from "lucide-react";
import { FilterChips, PageHeader, Pill, SearchField } from "@/components/console";
import { Sheet } from "@/components/admin/shared/Sheet";
import { filterKnown, sameCompany, visitsOfGuest } from "@/lib/hosting/admin";
import { knownGuests, knownHistory, knownLine, type KnownGuest } from "@/lib/hosting/directory";
import { SECTIONS } from "@/lib/hosting/fields";
import { sayDay, type Visit } from "@/lib/hosting/visit";
import css from "./hosting-admin.module.css";
import { useHostingAdminHref } from "./base";
import { adminStatus } from "@/lib/hosting/admin";

type Mode = "semua" | "orang" | "perusahaan";
const MODE_WORD: Record<Mode, string> = { semua: "Semua", orang: "Orang", perusahaan: "Perusahaan" };
/** What stays true about a guest from one visit to the next (the profile fields; see lib/hosting/directory.ts). */
const PROFILE = SECTIONS.flatMap(section => section.fields).filter(field => ["relation", "preferences", "personal", "interests", "relationHistory", "comfort"].includes(field.key));

function Fact({ label, value }: { label: string; value: string }) {
  return <><dt>{label}</dt><dd data-empty={value ? undefined : ""}>{value || "-"}</dd></>;
}

/**
 * Admin Hosting → Tamu & perusahaan (8 Dec 2026): everyone who has been a guest, found again by
 * WhatsApp number, with how often they came and every visit they were part of. It is the same
 * list the Hosting app offers when someone types a name, so a returning guest or company is never
 * typed twice. A row opens the person: what is known, what carries into a new visit, their visits.
 */
export function GuestsPage({ visits, today, openKey = null }: { visits: Visit[]; today: string; openKey?: string | null }) {
  const [mode, setMode] = useState<Mode>("semua");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(openKey);
  const known = useMemo(() => knownGuests(visits, today), [visits, today]);
  const shown = useMemo(() => filterKnown(known, query, mode), [known, query, mode]);
  const opened = open ? known.find(guest => guest.key === open) ?? null : null;
  const count = (value: Mode) => value === "semua" ? known.length : known.filter(guest => guest.mode === value).length;

  return <>
    <PageHeader title="Tamu & perusahaan" subtitle="Semua orang dan perusahaan yang pernah dijadwalkan datang. Dicocokkan lewat nomor WhatsApp, jadi kunjungan baru tidak perlu mengetik ulang data yang sudah ada." />
    <div className={css.toolbar}>
      <SearchField label="Cari tamu" placeholder="Cari nama, perusahaan, atau jabatan" value={query} onChange={setQuery} />
      <FilterChips<Mode> label="Saring tamu" value={mode} onChange={setMode} chips={(Object.keys(MODE_WORD) as Mode[]).map(value => ({ value, label: MODE_WORD[value], count: count(value) }))} />
    </div>
    {shown.length === 0
      ? <div className={`${css.tableWrap} ${css.empty}`}><UserSearch size={32} aria-hidden /><p className={css.muted}>{query ? "Tidak ada tamu yang cocok dengan pencarian ini." : "Belum ada tamu."}</p></div>
      : <div className={css.tableWrap}><table className={css.table}>
        <thead><tr><th scope="col">Nama</th><th scope="col">Perusahaan</th><th scope="col">Kunjungan</th><th scope="col">Terakhir</th></tr></thead>
        <tbody>{shown.map(guest => <tr key={guest.key} data-open={open === guest.key ? "" : undefined}>
          <td data-label="Nama"><button type="button" className={css.openButton} onClick={() => setOpen(guest.key)} aria-label={`Buka ${guest.name}`}>
            <strong>{guest.name}</strong><span className={css.muted}>{guest.mode === "perusahaan" ? "Perusahaan" : guest.position || "Orang"}</span></button></td>
          <td data-label="Perusahaan">{guest.mode === "perusahaan" ? guest.contact ? `Kontak ${guest.contact}` : "-" : guest.company || "-"}</td>
          <td data-label="Kunjungan" className={css.num}>{guest.visited > 0 ? `${guest.visited} kali` : "Belum pernah"}</td>
          <td data-label="Terakhir" className={css.num}>{guest.lastDate ? sayDay(guest.lastDate) : "-"}</td>
        </tr>)}</tbody>
      </table></div>}
    {opened && <GuestSheet guest={opened} known={known} visits={visits} today={today} onClose={() => setOpen(null)} onOpen={setOpen} />}
  </>;
}

function GuestSheet({ guest, known, visits, today, onClose, onOpen }: { guest: KnownGuest; known: KnownGuest[]; visits: Visit[]; today: string; onClose(): void; onOpen(key: string): void }) {
  const adminHref = useHostingAdminHref();
  const history = visitsOfGuest(visits, guest);
  const colleagues = sameCompany(known, guest);
  return <Sheet title={guest.name} onClose={onClose}>
    <div className={css.pills}><Pill tone={guest.visited > 0 ? "ok" : "neutral"}>{knownHistory(guest)}</Pill><Pill tone="neutral">{guest.mode === "perusahaan" ? "Perusahaan" : "Orang"}</Pill></div>

    <section className={css.sheetBlock} aria-labelledby="tamu-data">
      <h3 id="tamu-data" className={css.blockTitle}>Data</h3>
      <dl className={css.facts}>
        <Fact label="WhatsApp" value={guest.phone} />
        {guest.mode === "orang" ? <><Fact label="Jabatan" value={guest.position} /><Fact label="Perusahaan" value={guest.company} /></>
          : <><Fact label="Kontak" value={guest.contact} /><Fact label="Jumlah orang" value={guest.people ? String(guest.people) : ""} /></>}
      </dl>
    </section>

    <section className={css.sheetBlock} aria-labelledby="tamu-selera">
      <h3 id="tamu-selera" className={css.blockTitle}>Dikenali untuk kunjungan berikutnya</h3>
      <dl className={css.facts}>{PROFILE.map(field => <Fact key={field.key} label={field.label} value={guest.carry.details[field.key]?.trim() ?? ""} />)}</dl>
      <p className={css.small}>Ini terisi sendiri saat tamu ini dimasukkan ke kunjungan baru. Yang khusus satu kunjungan (agenda, ruang) tidak ikut.</p>
    </section>

    {colleagues.length > 0 && <section className={css.sheetBlock} aria-labelledby="tamu-rekan">
      <h3 id="tamu-rekan" className={css.blockTitle}>Rekan dari {guest.company}</h3>
      <ul className={css.people}>{colleagues.map(other => <li key={other.key} className={css.person}>
        <button type="button" className={css.openButton} onClick={() => onOpen(other.key)}><strong>{other.name}</strong><span className={css.muted}>{knownLine(other) || knownHistory(other)}</span></button>
      </li>)}</ul>
    </section>}

    <section className={css.sheetBlock} aria-labelledby="tamu-riwayat">
      <h3 id="tamu-riwayat" className={css.blockTitle}>Kunjungan ({history.length})</h3>
      <ul className={css.people}>{history.map(visit => {
        const status = adminStatus(visit, today);
        return <li key={visit.id} className={css.person}>
          <span><a href={adminHref("kunjungan", `&id=${visit.id}`)}><strong>{visit.title}</strong></a><span className={css.muted}>{sayDay(visit.date)} · {visit.owner}</span></span>
          <Pill tone={status.tone}>{status.word}</Pill>
        </li>;
      })}</ul>
    </section>
  </Sheet>;
}
