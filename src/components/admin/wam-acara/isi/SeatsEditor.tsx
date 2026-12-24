"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeftRight, ClipboardPaste, Search, Undo2 } from "lucide-react";
import { ConsoleButton, Pill } from "@/components/console";
import type { ConfirmOptions } from "@/components/pra-wam/ConfirmDialog";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import { hasSeat, sameCells, seatCells, seatClashes, seatFromCells, seatLabel, seatsInputSchema, type SeatCells, type SeatsInput } from "@/lib/main-wam/admin/trips";
import { fold } from "@/lib/main-wam/admin/tsv";
import type { MwTrip, MwTripSeat } from "@/lib/main-wam/types";
import { PersonSelect } from "./fields";
import { Sheet } from "./Sheet";
import base from "./isi.module.css";
import css from "./seats.module.css";

export type SeatRow = SeatsInput["seats"][number];
type Filter = "semua" | "belum" | "sama";
type Person = { id: string; fullName: string; department: string };

/**
 * Kursi of one Perjalanan step (24 Dec 2026, "mengganti kursi sangat sulit"): everyone in one table,
 * Gerbong (or Kendaraan) and Kursi typed in place, a search by name, "Belum dapat kursi", Tukar
 * between two people, and one Simpan that sends only the rows that changed (replace off, so
 * nobody else is touched). Two people on one numbered seat are flagged in the row and asked about
 * before saving. Tempel dari Excel stays as the second way in.
 */
export function SeatsSheet({ trip, when, seats, people, busy, confirm, onClose, onPaste, onSave }: {
  trip: MwTrip; when: string; seats: readonly MwTripSeat[]; people: readonly AdminPerson[]; busy: boolean;
  confirm: (options: ConfirmOptions) => Promise<boolean>; onClose: () => void; onPaste: () => void; onSave: (seats: SeatRow[]) => void;
}) {
  const id = useId();
  const train = trip.kind === "kereta";
  const placeLabel = train ? "Gerbong" : "Kendaraan";
  const saved = useMemo(() => new Map(seats.map(seat => [seat.employeeId, seat])), [seats]);
  // Everyone who can get a seat, and anyone who holds one but is no longer active.
  const everyone = useMemo<Person[]>(() => {
    const known = new Set(people.map(person => person.id));
    const gone = seats.filter(seat => !known.has(seat.employeeId)).map(seat => ({ id: seat.employeeId, fullName: "Karyawan nonaktif", department: "" }));
    return [...people, ...gone].sort((a, b) => a.fullName.localeCompare(b.fullName, "id"));
  }, [people, seats]);
  const names = useMemo(() => new Map(everyone.map(person => [person.id, person.fullName])), [everyone]);

  const [edits, setEdits] = useState<ReadonlyMap<string, SeatCells>>(new Map());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("semua");
  const [swapFrom, setSwapFrom] = useState<string | null>(null);
  const [swapTo, setSwapTo] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const swapButtons = useRef(new Map<string, HTMLButtonElement>());

  const savedCells = (personId: string) => seatCells(saved.get(personId), train);
  const cellsOf = (personId: string) => edits.get(personId) ?? savedCells(personId);
  const changed = everyone.filter(person => edits.has(person.id) && !sameCells(edits.get(person.id)!, savedCells(person.id)));
  const changedIds = new Set(changed.map(person => person.id));
  const clashes = seatClashes(everyone.map(person => ({ employeeId: person.id, cells: cellsOf(person.id) })));
  const clashWith = new Map<string, string[]>();
  for (const group of clashes) for (const personId of group) clashWith.set(personId, group.filter(other => other !== personId));
  const withSeat = everyone.filter(person => hasSeat(cellsOf(person.id))).length;
  const without = everyone.filter(person => !hasSeat(savedCells(person.id))).length;

  const wanted = fold(query);
  const shown = everyone.filter(person => {
    if (wanted && !fold(person.fullName).includes(wanted)) return false;
    // A row being edited stays in view, so typing a seat does not make it jump away.
    if (filter === "belum") return !hasSeat(savedCells(person.id)) || edits.has(person.id);
    if (filter === "sama") return clashWith.has(person.id) || edits.has(person.id);
    return true;
  });

  const edit = (personId: string, patch: Partial<SeatCells>) => {
    setEdits(current => new Map(current).set(personId, { ...(current.get(personId) ?? savedCells(personId)), ...patch }));
    setNotice(""); setProblem("");
  };
  const undo = (personId: string) => { setEdits(current => { const next = new Map(current); next.delete(personId); return next; }); setNotice(`Perubahan ${names.get(personId)} dibatalkan.`); };
  const startSwap = (personId: string) => { setSwapFrom(personId); setSwapTo(null); setNotice(""); };
  const endSwap = () => { const from = swapFrom; setSwapFrom(null); setSwapTo(null); if (from) requestAnimationFrame(() => swapButtons.current.get(from)?.focus()); };
  function swap() {
    if (!swapFrom || !swapTo || swapFrom === swapTo) return;
    const a = cellsOf(swapFrom), b = cellsOf(swapTo);
    setEdits(current => new Map(current).set(swapFrom, b).set(swapTo, a));
    setNotice(`Kursi ${names.get(swapFrom)} dan ${names.get(swapTo)} ditukar. Tekan Simpan untuk menerapkan.`);
    setProblem("");
    endSwap();
  }

  async function leave(then: () => void) {
    if (changed.length && !(await confirm({ title: "Buang perubahan?", body: `${changed.length} perubahan kursi belum disimpan.`, confirmLabel: "Buang", cancelLabel: "Kembali", danger: true }))) return;
    then();
  }

  async function submit() {
    if (!changed.length) return;
    const rows = changed.map(person => seatFromCells(person.id, cellsOf(person.id), train, saved.get(person.id)));
    const checked = seatsInputSchema.safeParse({ seats: rows, replace: false });
    if (!checked.success) { setProblem(checked.error.issues[0]?.message ?? "Ada isian yang belum benar."); return; }
    const touching = clashes.filter(group => group.some(personId => changedIds.has(personId)));
    if (touching.length) {
      const ok = await confirm({
        title: "Ada kursi yang dipakai dua orang",
        body: <>
          <ul className={css.clashList}>{touching.map(group => <li key={group.join()}>{seatLabel(cellsOf(group[0]), train)}: {group.map(personId => names.get(personId)).join(" dan ")}</li>)}</ul>
          <p>Ubah dulu salah satunya, atau simpan saja kalau memang begitu.</p>
        </>,
        confirmLabel: "Tetap simpan", cancelLabel: "Ubah dulu",
      });
      if (!ok) { setFilter("sama"); return; }
    }
    onSave(checked.data.seats);
  }

  const swapKey = (event: KeyboardEvent) => { if (event.key === "Enter") { event.preventDefault(); swap(); } if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); endSwap(); } };
  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "semua", label: "Semua", count: everyone.length },
    { value: "belum", label: "Belum dapat kursi", count: without },
    ...(clashes.length || filter === "sama" ? [{ value: "sama" as const, label: "Kursi sama", count: clashes.reduce((sum, group) => sum + group.length, 0) }] : []),
  ];

  return <Sheet title={`Kursi · ${trip.title}`} subtitle={`${when} · ${withSeat} dari ${everyone.length} orang sudah dapat kursi`} wide busy={busy}
    onClose={() => void leave(onClose)} onSubmit={() => void submit()}
    footer={<>
      <ConsoleButton className={base.push} icon={<ClipboardPaste size={18} aria-hidden />} disabled={busy} onClick={() => void leave(onPaste)}>Tempel dari Excel</ConsoleButton>
      <ConsoleButton disabled={busy} onClick={() => void leave(onClose)}>Tutup</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={busy || !changed.length}>{busy ? "Menyimpan" : changed.length ? `Simpan ${changed.length} perubahan` : "Simpan perubahan"}</ConsoleButton>
    </>}>
    <div className={css.tools}>
      <div className={css.search}>
        <label htmlFor={`${id}-cari`}>Cari nama</label>
        <div className={css.searchBox}>
          <Search size={18} aria-hidden />
          <input id={`${id}-cari`} className="input" type="search" value={query} placeholder="Ketik nama" autoComplete="off"
            onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} />
        </div>
      </div>
      <div className={css.filters} role="group" aria-label="Tampilkan">
        {filters.map(option => <button key={option.value} type="button" className={css.filter} aria-pressed={filter === option.value} onClick={() => setFilter(option.value)}>
          {option.label} <span className={css.count}>{option.count}</span>
        </button>)}
      </div>
    </div>
    <p className={base.hint}>{train ? "Gerbong dan kursi tersimpan sebagai Gerbong 3 · Kursi 12A, seperti di tiket peserta." : "Kendaraan, misalnya Bus 2. Kursi boleh kosong."} Kosongkan keduanya untuk melepas kursi.</p>
    <p className={css.notice} role="status" aria-live="polite">{notice}</p>
    {problem && <p className={base.error} role="alert">{problem}</p>}

    {shown.length ? <table className={css.table}>
      <caption className="sr-only">Kursi tiap orang di {trip.title}</caption>
      <thead><tr><th scope="col">Nama</th><th scope="col">{placeLabel}</th><th scope="col">Kursi</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
      <tbody>{shown.flatMap(person => {
        const cells = cellsOf(person.id);
        const isChanged = changedIds.has(person.id);
        const others = clashWith.get(person.id);
        const row = <tr key={person.id} className={others ? css.rowClash : isChanged ? css.rowChanged : undefined}>
          <th scope="row" className={css.who}>
            <span className={css.name}>{person.fullName}</span>
            {person.department && <span className={css.dept}>{person.department}</span>}
            {(isChanged || others) && <span className={css.flags}>
              {isChanged && <Pill tone="blue">Diubah</Pill>}
              {others && <Pill tone="bad" wrap>Sama dengan {others.map(other => names.get(other)).join(", ")}</Pill>}
            </span>}
          </th>
          <td className={css.cell}>
            <span className={css.cellLabel} aria-hidden>{placeLabel}</span>
            <input className="input" value={cells.place} maxLength={train ? 16 : 60} placeholder={train ? "mis. 3" : "mis. Bus 2"} aria-label={`${placeLabel} ${person.fullName}`}
              aria-invalid={others ? true : undefined} disabled={busy} onChange={event => edit(person.id, { place: event.target.value })} />
          </td>
          <td className={css.cell}>
            <span className={css.cellLabel} aria-hidden>Kursi</span>
            <input className="input" value={cells.chair} maxLength={train ? 24 : 60} placeholder="mis. 12A" aria-label={`Kursi ${person.fullName}`}
              aria-invalid={others ? true : undefined} disabled={busy} onChange={event => edit(person.id, { chair: event.target.value })} />
          </td>
          <td className={css.rowActions}>
            <button type="button" className={css.action} disabled={busy} aria-expanded={swapFrom === person.id} aria-label={`Tukar kursi ${person.fullName}`}
              ref={element => { if (element) swapButtons.current.set(person.id, element); else swapButtons.current.delete(person.id); }}
              onClick={() => (swapFrom === person.id ? endSwap() : startSwap(person.id))}><ArrowLeftRight size={18} aria-hidden /><span>Tukar</span></button>
            {isChanged && <button type="button" className={css.action} disabled={busy} aria-label={`Batalkan perubahan ${person.fullName}`} onClick={() => undo(person.id)}><Undo2 size={18} aria-hidden /><span>Batalkan</span></button>}
          </td>
        </tr>;
        if (swapFrom !== person.id) return [row];
        const pickable = everyone.filter(other => other.id !== person.id).map(other => ({ id: other.id, fullName: other.fullName, name: other.fullName, department: other.department }));
        return [row, <tr key={`${person.id}-tukar`} className={css.swapRow}>
          <td colSpan={4}>
            <div className={css.swap} role="group" aria-labelledby={`${id}-tukar-judul`} onKeyDown={swapKey}>
              <p id={`${id}-tukar-judul`} className={css.swapTitle}>Tukar kursi {person.fullName} ({seatLabel(cells, train)}) dengan</p>
              <div className={css.swapTools}>
                <label htmlFor={`${id}-tukar`} className="sr-only">Orang yang ditukar dengan {person.fullName}</label>
                <PersonSelect id={`${id}-tukar`} people={pickable} value={swapTo} onChange={setSwapTo} placeholder="Ketik nama" />
                <ConsoleButton variant="primary" disabled={!swapTo} onClick={swap}>Tukar</ConsoleButton>
                <ConsoleButton onClick={endSwap}>Batal</ConsoleButton>
              </div>
              {swapTo && <p className={base.hint}>{names.get(swapTo)} sekarang: {seatLabel(cellsOf(swapTo), train)}.</p>}
            </div>
          </td>
        </tr>];
      })}</tbody>
    </table> : <div className={base.empty}><p>{!everyone.length ? "Belum ada data karyawan." : wanted ? "Tidak ada nama yang cocok." : filter === "belum" ? "Semua orang sudah dapat kursi." : "Tidak ada kursi yang dipakai dua orang."}</p></div>}
  </Sheet>;
}
