"use client";

import { useId, useState } from "react";
import { ArrowLeftRight, Pencil, Plus, Shuffle, Trash2, UserMinus } from "lucide-react";
import { ConsoleButton } from "@/components/console";
import { Sheet, SheetError } from "../isi/Sheet";
import isi from "../isi/isi.module.css";
import {
  AWARD_LABEL_MAX, AWARD_SEAT_MAX, AWARD_TABLE_MAX, freeSeatOf,
  type AwardAdminData, type AwardAdminPerson, type AwardAdminTable, type AwardInput, type AwardZone,
} from "@/lib/main-wam/award-seating";
import { mainWamAdminApi } from "@/lib/routes";
import css from "./meja-award.module.css";

/*
 * Admin WAM 2026 → Meja Award Night (owner, 24 Dec 2026): the round tables with who sits where by seat, the guests
 * without a table, and the changes: add, label or remove a table, its zone (depan nearest the stage, umum), move a
 * guest to another table and seat (a taken seat is swapped), take a guest off, and Bagikan otomatis (BOD in front,
 * each kelompok at neighbouring tables), which replaces the whole plan after a confirm.
 */

const NOT_SAVED = "Belum tersimpan. Periksa koneksi lalu coba lagi.";
const ZONE_LABEL: Record<AwardZone, string> = { depan: "Depan", umum: "Umum" };

type Moving = { person: AwardAdminPerson; table: number | null; seat: number | null };

export function MejaAwardAdmin({ initial, preview = false }: { initial: AwardAdminData | null; preview?: boolean }) {
  const [data, setData] = useState<AwardAdminData | null>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [editing, setEditing] = useState<AwardAdminTable | "baru" | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);

  async function act(input: AwardInput): Promise<boolean> {
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang disimpan.", bad: false }); return true; }
    setBusy(true); setMessage(null);
    try {
      const response = await fetch(mainWamAdminApi.awardTables, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      const json = await response.json().catch(() => null) as { data?: AwardAdminData; message?: string; error?: string } | null;
      if (!response.ok) { setMessage({ text: json?.error ?? json?.message ?? NOT_SAVED, bad: true }); return false; }
      if (json?.data) setData(json.data);
      setMessage({ text: json?.message || "Tersimpan.", bad: false });
      return true;
    } catch {
      setMessage({ text: NOT_SAVED, bad: true });
      return false;
    } finally { setBusy(false); }
  }

  if (!data) return <p className={isi.note} role="alert">Meja Award Night belum dapat dimuat. Muat ulang halaman ini.</p>;
  if (!data.migrated) return <div className={isi.empty}><h2>Menunggu pembaruan sistem</h2><p>Meja Award Night aktif setelah pembaruan database dijalankan. Hubungi tim CoE.</p></div>;

  const seatedCount = data.tables.reduce((sum, table) => sum + table.seats.length, 0);
  const deal = () => {
    const replacing = data.tables.length ? ` Denah sekarang (${data.tables.length} meja, ${seatedCount} tamu) diganti seluruhnya.` : "";
    if (window.confirm(`Bagikan ${data.guests} tamu ke meja secara otomatis? BOD di meja depan, tiap kelompok di meja yang berdekatan.${replacing}`)) void act({ action: "bagikan" });
  };
  const sheetError = message?.bad ? message.text : null;
  return <div className={css.page}>
    <div className={css.toolbar}>
      <p className={css.summary}><b>{data.guests} tamu</b> · {seatedCount} sudah punya kursi · {data.unseated.length} belum · {data.tables.length} meja</p>
      <div className={css.actions}>
        <ConsoleButton icon={<Plus size={16} />} disabled={busy || data.tables.length >= AWARD_TABLE_MAX} onClick={() => setEditing("baru")}>Tambah meja</ConsoleButton>
        <ConsoleButton variant="primary" icon={<Shuffle size={16} />} disabled={busy || !data.guests} onClick={deal}>Bagikan otomatis</ConsoleButton>
      </div>
    </div>
    <p className={isi.note}>Tamu Award Night: semua akun WAM aktif kecuali Navigator WAM. Kursi 1 menghadap panggung, lalu searah jarum jam.</p>
    {message && <p className={message.bad ? css.bad : css.ok} role={message.bad ? "alert" : "status"}>{message.text}</p>}

    {data.tables.length === 0
      ? <div className={isi.empty}><h2>Belum ada meja</h2><p>Bagikan otomatis untuk membuat meja dari daftar tamu, atau tambah meja satu per satu.</p></div>
      : <ul className={css.tables}>
        {data.tables.map(table => <li key={table.number} className={css.table}>
          <div className={css.tableHead}>
            <h2>Meja {table.number}{table.label && <span className={css.tableLabel}> · {table.label}</span>}</h2>
            <span className={`${css.zone} ${table.zone === "depan" ? css.zoneFront : ""}`}>{ZONE_LABEL[table.zone]}</span>
          </div>
          {table.seats.length
            ? <ol className={css.seats}>
              {table.seats.map(person => <li key={person.employeeId} className={css.seat}>
                <span className={css.seatNo}>{person.seat}</span>
                <span className={css.person}><b>{person.name || "Tanpa nama"}</b>{personMeta(person) && <span className={css.meta}>{personMeta(person)}</span>}</span>
                <ConsoleButton className={css.small} icon={<ArrowLeftRight size={14} />} disabled={busy} aria-label={`Pindah ${person.name}`}
                  onClick={() => setMoving({ person, table: table.number, seat: person.seat })}>Pindah</ConsoleButton>
              </li>)}
            </ol>
            : <p className={isi.hint}>Meja ini belum ada tamunya.</p>}
          <div className={css.actions}>
            <ConsoleButton icon={<Pencil size={16} />} disabled={busy} onClick={() => setEditing(table)}>Ubah meja</ConsoleButton>
            <ConsoleButton icon={<Trash2 size={16} />} disabled={busy} onClick={() => {
              const who = table.seats.length ? ` ${table.seats.length} tamunya jadi belum punya meja.` : "";
              if (window.confirm(`Hapus Meja ${table.number}?${who}`)) void act({ action: "hapus-meja", number: table.number });
            }}>Hapus</ConsoleButton>
          </div>
        </li>)}
      </ul>}

    <section className={css.unseated} aria-labelledby="meja-belum">
      <h2 id="meja-belum">Belum punya meja ({data.unseated.length})</h2>
      {data.unseated.length
        ? <ul className={css.seats}>
          {data.unseated.map(person => <li key={person.employeeId} className={css.seat}>
            <span className={css.person}><b>{person.name || "Tanpa nama"}</b>{personMeta(person) && <span className={css.meta}>{personMeta(person)}</span>}</span>
            <ConsoleButton className={css.small} icon={<Plus size={14} />} disabled={busy || !data.tables.length} aria-label={`Atur meja ${person.name}`}
              onClick={() => setMoving({ person, table: null, seat: null })}>Atur meja</ConsoleButton>
          </li>)}
        </ul>
        : <p className={isi.hint}>Semua tamu sudah punya kursi.</p>}
    </section>

    {editing && <SheetError.Provider value={sheetError}>
      <TableSheet table={editing === "baru" ? null : editing} busy={busy} onClose={() => setEditing(null)}
        onSave={async input => { if (await act(input)) setEditing(null); }} />
    </SheetError.Provider>}
    {moving && <SheetError.Provider value={sheetError}>
      <MoveSheet moving={moving} tables={data.tables} busy={busy} onClose={() => setMoving(null)}
        onSave={async input => { if (await act(input)) setMoving(null); }} />
    </SheetError.Provider>}
  </div>;
}

const personMeta = (person: AwardAdminPerson) => [person.bod ? "BOD" : "", person.group, person.department].filter(Boolean).join(" · ");

function TableSheet({ table, busy, onClose, onSave }: { table: AwardAdminTable | null; busy: boolean; onClose: () => void; onSave: (input: AwardInput) => void }) {
  const id = useId();
  const [label, setLabel] = useState(table?.label ?? "");
  const [zone, setZone] = useState<AwardZone>(table?.zone ?? "umum");
  const submit = () => onSave(table ? { action: "ubah-meja", number: table.number, label: label.trim(), zone } : { action: "tambah-meja", label: label.trim(), zone });
  return <Sheet title={table ? `Ubah Meja ${table.number}` : "Tambah meja"} subtitle="Label dan letak meja di denah." busy={busy} onClose={onClose} onSubmit={submit}
    footer={<>
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={busy}>{busy ? "Menyimpan" : "Simpan"}</ConsoleButton>
    </>}>
    <div className={isi.field}>
      <label htmlFor={`${id}-label`}>Label meja (boleh kosong)</label>
      <input id={`${id}-label`} className="input" value={label} maxLength={AWARD_LABEL_MAX} onChange={event => setLabel(event.target.value)} />
      <p className={isi.hint}>Misalnya BOD atau nama kelompok. Tampil di samping nomor meja.</p>
    </div>
    <fieldset className={`${isi.field} ${css.fieldset}`}>
      <legend className={isi.label}>Letak</legend>
      <div className={isi.segmentedField}>
        <label className={isi.segment}><input type="radio" name={`${id}-zone`} checked={zone === "depan"} onChange={() => setZone("depan")} />Depan, dekat panggung</label>
        <label className={isi.segment}><input type="radio" name={`${id}-zone`} checked={zone === "umum"} onChange={() => setZone("umum")} />Umum</label>
      </div>
    </fieldset>
  </Sheet>;
}

function MoveSheet({ moving, tables, busy, onClose, onSave }: {
  moving: Moving; tables: AwardAdminTable[]; busy: boolean; onClose: () => void; onSave: (input: AwardInput) => void;
}) {
  const id = useId();
  const startTable = moving.table ?? tables[0]?.number ?? 1;
  const takenAt = (number: number) => tables.find(table => table.number === number)?.seats ?? [];
  const firstFree = (number: number) => freeSeatOf(takenAt(number).filter(person => person.employeeId !== moving.person.employeeId).map(person => person.seat)) ?? 1;
  const [table, setTable] = useState(startTable);
  const [seat, setSeat] = useState(moving.seat ?? firstFree(startTable));
  const holder = takenAt(table).find(person => person.seat === seat && person.employeeId !== moving.person.employeeId) ?? null;
  const swapBlocked = Boolean(holder && moving.table === null);
  return <Sheet title={moving.table ? "Pindah kursi" : "Atur meja"} subtitle={moving.person.name} busy={busy} onClose={onClose}
    onSubmit={() => { if (!swapBlocked) onSave({ action: "pindah", employeeId: moving.person.employeeId, table, seat }); }}
    footer={<>
      {moving.table !== null && <ConsoleButton icon={<UserMinus size={16} />} disabled={busy} onClick={() => onSave({ action: "lepas", employeeId: moving.person.employeeId })}>Lepas dari meja</ConsoleButton>}
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={busy || swapBlocked}>{busy ? "Menyimpan" : holder ? "Tukar kursi" : "Simpan"}</ConsoleButton>
    </>}>
    <div className={isi.field}>
      <label htmlFor={`${id}-table`}>Meja</label>
      <select id={`${id}-table`} className="select" value={table} onChange={event => { const next = Number(event.target.value); setTable(next); setSeat(firstFree(next)); }}>
        {tables.map(item => <option key={item.number} value={item.number}>Meja {item.number}{item.label ? ` · ${item.label}` : ""} ({item.seats.length} tamu)</option>)}
      </select>
    </div>
    <div className={isi.field}>
      <label htmlFor={`${id}-seat`}>Kursi</label>
      <select id={`${id}-seat`} className="select" value={seat} onChange={event => setSeat(Number(event.target.value))}>
        {Array.from({ length: AWARD_SEAT_MAX }, (_, index) => index + 1).map(number => {
          const who = takenAt(table).find(person => person.seat === number);
          const text = !who ? "kosong" : who.employeeId === moving.person.employeeId ? "kursinya sekarang" : who.name || "terisi";
          return <option key={number} value={number}>Kursi {number} · {text}</option>;
        })}
      </select>
      <p className={isi.hint}>{swapBlocked
        ? `Kursi ini sudah terisi ${holder!.name}. Pilih kursi kosong.`
        : holder ? `Kursi ini terisi ${holder.name}; keduanya bertukar kursi.` : "Kursi 1 menghadap panggung, lalu searah jarum jam."}</p>
    </div>
  </Sheet>;
}
