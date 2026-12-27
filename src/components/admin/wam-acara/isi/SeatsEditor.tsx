"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeftRight, ClipboardPaste, Plus, Search, Trash2, Undo2 } from "lucide-react";
import { ConsoleButton, Pill } from "@/components/console";
import type { ConfirmOptions } from "@/components/pra-wam/ConfirmDialog";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import { hasSeat, sameCells, seatCells, seatClashes, seatFromCells, seatLabel, seatsInputSchema, joinTrainSeat, type SeatCells, type SeatsInput } from "@/lib/main-wam/admin/trips";
import { fold } from "@/lib/main-wam/admin/tsv";
import { MAX_TRIP_GUESTS, type MwTrip, type MwTripSeat, type TripGuest } from "@/lib/main-wam/types";
import { PersonSelect } from "./fields";
import { Sheet } from "./Sheet";
import base from "./isi.module.css";
import css from "./seats.module.css";

export type SeatRow = SeatsInput["seats"][number];
type Filter = "semua" | "belum" | "sama";
type Person = { id: string; fullName: string; department: string };
type GuestRow = { key: string; name: string; cells: SeatCells };
const guestSeat = (row: GuestRow): TripGuest => ({ name: row.name.trim(), seat: joinTrainSeat(row.cells.place, row.cells.chair) });
const guestLabel = (row: GuestRow, index: number) => row.name.trim() || `Orang ${index + 1}`;

/**
 * Kursi of one Perjalanan step (24 Dec 2026, "mengganti kursi sangat sulit"): everyone in one table,
 * Gerbong (or Kendaraan) and Kursi typed in place, a search by name, "Belum dapat kursi", Tukar
 * between two people, and one Simpan that sends only the rows that changed (replace off, so
 * nobody else is touched). Two people on one numbered seat are flagged in the row and asked about
 * before saving. Tempel dari Excel stays as the second way in. On a train, "Bukan peserta" on top
 * holds who else travels along (27 Dec 2026: two photographers): a typed name and a seat, saved with
 * the same Simpan and shown on the participants' seat map.
 */
export function SeatsSheet({ trip, when, seats, guests: savedGuests = [], people, busy, confirm, onClose, onPaste, onSave }: {
  trip: MwTrip; when: string; seats: readonly MwTripSeat[]; guests?: readonly TripGuest[]; people: readonly AdminPerson[]; busy: boolean;
  confirm: (options: ConfirmOptions) => Promise<boolean>; onClose: () => void; onPaste: () => void; onSave: (seats: SeatRow[], guests?: TripGuest[]) => void;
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
  const guestKey = useRef(savedGuests.length);
  const [guests, setGuests] = useState<GuestRow[]>(() => savedGuests.map((guest, index) => ({ key: `tamu-${index}`, name: guest.name, cells: seatCells({ seat: guest.seat, vehicle: "" }, true) })));
  const swapButtons = useRef(new Map<string, HTMLButtonElement>());

  const savedCells = (personId: string) => seatCells(saved.get(personId), train);
  const cellsOf = (personId: string) => edits.get(personId) ?? savedCells(personId);
  const changed = everyone.filter(person => edits.has(person.id) && !sameCells(edits.get(person.id)!, savedCells(person.id)));
  const changedIds = new Set(changed.map(person => person.id));
  const guestList = guests.filter(row => row.name.trim() || hasSeat(row.cells));
  const guestTexts = guestList.map(row => JSON.stringify(guestSeat(row))), savedTexts = savedGuests.map(guest => JSON.stringify({ name: guest.name, seat: guest.seat }));
  const guestChanges = Array.from({ length: Math.max(guestTexts.length, savedTexts.length) }, (_, index) => guestTexts[index] !== savedTexts[index]).filter(Boolean).length;
  const changes = changed.length + guestChanges;
  const labelOf = (key: string) => names.get(key) ?? guests.map(guestLabel)[guests.findIndex(row => row.key === key)] ?? "";
  const clashes = seatClashes([...everyone.map(person => ({ employeeId: person.id, cells: cellsOf(person.id) })), ...guests.map(row => ({ employeeId: row.key, cells: row.cells }))]);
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
  const editGuest = (key: string, patch: Partial<Pick<GuestRow, "name">> & Partial<SeatCells>) => {
    const { name, ...cells } = patch;
    setGuests(current => current.map(row => (row.key === key ? { ...row, name: name ?? row.name, cells: { ...row.cells, ...cells } } : row)));
    setNotice(""); setProblem("");
  };
  const addGuest = () => { const key = `tamu-${guestKey.current++}`; setGuests(current => [...current, { key, name: "", cells: { place: "", chair: "" } }]); requestAnimationFrame(() => document.getElementById(`${id}-${key}`)?.focus()); };
  const removeGuest = (row: GuestRow, index: number) => { setGuests(current => current.filter(item => item.key !== row.key)); setNotice(`${guestLabel(row, index)} dilepas. Tekan Simpan untuk menerapkan.`); setProblem(""); };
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
    if (changes && !(await confirm({ title: "Buang perubahan?", body: `${changes} perubahan kursi belum disimpan.`, confirmLabel: "Buang", cancelLabel: "Kembali", danger: true }))) return;
    then();
  }

  async function submit() {
    if (!changes) return;
    const rows = changed.map(person => seatFromCells(person.id, cellsOf(person.id), train, saved.get(person.id)));
    const checked = seatsInputSchema.safeParse({ seats: rows, replace: false, ...(guestChanges ? { guests: guestList.map(guestSeat) } : {}) });
    if (!checked.success) { setProblem(checked.error.issues[0]?.message ?? "Ada isian yang belum benar."); return; }
    const touching = clashes.filter(group => group.some(key => changedIds.has(key) || (guestChanges > 0 && guests.some(row => row.key === key))));
    if (touching.length) {
      const ok = await confirm({
        title: "Ada kursi yang dipakai dua orang",
        body: <>
          <ul className={css.clashList}>{touching.map(group => <li key={group.join()}>{seatLabel(guests.find(row => row.key === group[0])?.cells ?? cellsOf(group[0]), train)}: {group.map(labelOf).join(" dan ")}</li>)}</ul>
          <p>Ubah dulu salah satunya, atau simpan saja kalau memang begitu.</p>
        </>,
        confirmLabel: "Tetap simpan", cancelLabel: "Ubah dulu",
      });
      if (!ok) { setFilter("sama"); return; }
    }
    onSave(checked.data.seats, checked.data.guests);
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
      <ConsoleButton type="submit" variant="primary" disabled={busy || !changes}>{busy ? "Menyimpan" : changes ? `Simpan ${changes} perubahan` : "Simpan perubahan"}</ConsoleButton>
    </>}>
    {train && <section className={css.guests} aria-labelledby={`${id}-tamu`}>
      <h3 id={`${id}-tamu`} className={css.guestsTitle}>Bukan peserta</h3>
      <p className={base.hint}>Fotografer atau kru yang ikut naik kereta ini. Namanya tampil di denah kursi peserta.</p>
      {guests.length > 0 && <ul className={css.guestList}>
        {guests.map((row, index) => {
          const label = guestLabel(row, index), others = clashWith.get(row.key);
          return <li key={row.key} className={css.guest}>
            <label className={css.guestName}><span>Nama</span>
              <input id={`${id}-${row.key}`} className="input" value={row.name} maxLength={40} placeholder="mis. Fotografer 1" autoComplete="off" disabled={busy} onChange={event => editGuest(row.key, { name: event.target.value })} /></label>
            <label><span>Gerbong</span>
              <input className="input" value={row.cells.place} maxLength={16} placeholder="mis. 3" aria-label={`Gerbong ${label}`} aria-invalid={others ? true : undefined} disabled={busy} onChange={event => editGuest(row.key, { place: event.target.value })} /></label>
            <label><span>Kursi</span>
              <input className="input" value={row.cells.chair} maxLength={24} placeholder="mis. 12A" aria-label={`Kursi ${label}`} aria-invalid={others ? true : undefined} disabled={busy} onChange={event => editGuest(row.key, { chair: event.target.value })} /></label>
            <button type="button" className={css.action} disabled={busy} aria-label={`Lepas ${label}`} onClick={() => removeGuest(row, index)}><Trash2 size={18} aria-hidden /><span>Lepas</span></button>
            {others && <span className={css.guestClash}><Pill tone="bad" wrap>Sama dengan {others.map(labelOf).join(", ")}</Pill></span>}
          </li>;
        })}
      </ul>}
      <ConsoleButton icon={<Plus size={18} aria-hidden />} disabled={busy || guests.length >= MAX_TRIP_GUESTS} onClick={addGuest}>Tambah orang</ConsoleButton>
    </section>}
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
              {others && <Pill tone="bad" wrap>Sama dengan {others.map(labelOf).join(", ")}</Pill>}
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
