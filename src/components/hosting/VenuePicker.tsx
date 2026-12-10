"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Segmented } from "@/components/hr/ui";
import { FloorPlan } from "@/components/pra-wam/FloorPlan";
import { errorText } from "@/components/pra-wam/api";
import type { Room } from "@/lib/pra-wam/appraisal";
import type { PlanStatus } from "@/lib/pra-wam/floor-plan";
import { otherPlaces, roomLine, tickedRooms, usageLine, venueStatus, visitSlot, type RoomsAnswer } from "@/lib/hosting/rooms";
import { sayDay, sayTimes, type Visit } from "@/lib/hosting/visit";
import css from "./hosting.module.css";

/** Loads the floor plan's rooms; with a visit's hours, also what is booked then. */
export type RoomsLoader = (slot?: { date: string; time: string; endTime: string }) => Promise<RoomsAnswer>;

type Load = { state: "memuat" } | { state: "gagal"; text: string } | { state: "siap"; answer: RoomsAnswer };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * "Ruang yang diminta" (10 Dec 2026): the rooms HR/GA ticked, on the office floor plan or as a list,
 * each with its state at the visit's hours (free, or booked with what and by whom), and the places
 * outside the plan as quick picks. A booked room can still be picked, with a warning: nothing is
 * booked from here. The visit keeps the room's name, so typing one by hand stays possible above.
 */
export function VenuePicker({ visit, ids, venues, value, onPick, load }: {
  visit: Pick<Visit, "date" | "time" | "endTime">; ids: string[]; venues: string[]; value: string; onPick(name: string): void; load: RoomsLoader;
}) {
  const [loaded, setLoaded] = useState<Load>({ state: "memuat" });
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<"denah" | "daftar">("denah");
  const { date, time, endTime } = visit;

  useEffect(() => {
    let alive = true;
    load({ date, time, endTime }).then(
      answer => { if (alive) setLoaded({ state: "siap", answer }); },
      problem => { if (alive) setLoaded({ state: "gagal", text: errorText(problem) }); },
    );
    return () => { alive = false; };
  }, [load, date, time, endTime, attempt]);

  const slot = visitSlot(visit);
  const when = `${sayDay(date)}, ${sayTimes(time, slot.estimated ? "" : endTime)}${slot.estimated ? " (perkiraan 2 jam, jam selesai belum diisi)" : ""}`;
  const retry = () => { setLoaded({ state: "memuat" }); setAttempt(count => count + 1); };

  if (loaded.state === "memuat") return <div className={css.venueBox} aria-busy="true">
    <p className={css.small} role="status">Memeriksa jadwal ruang…</p>
    <div className={css.venueSkeleton} aria-hidden><span /><span /><span /></div>
  </div>;
  if (loaded.state === "gagal" || !loaded.answer.ready) return <div className={css.venueBox}>
    <p className={css.warn} role="status">{loaded.state === "gagal" ? `Jadwal ruang belum bisa dibaca. ${loaded.text}` : "Denah ruang belum tersedia."} Tulis nama ruangnya di atas, atau coba lagi.</p>
    <button type="button" className={css.photoButton} onClick={retry}><RefreshCw size={18} aria-hidden />Coba lagi</button>
    <PlaceChips places={venues} value={value} onPick={onPick} />
  </div>;

  const { answer } = loaded;
  const rooms = tickedRooms(answer.rooms, ids);
  const statusOf = (room: Room) => venueStatus(room.id, answer.uses);
  const picked = rooms.find(room => same(room.name, value)) ?? null;
  const pickedStatus = picked ? statusOf(picked) : null;
  const pick = (room: Room) => onPick(picked?.id === room.id ? "" : room.name);
  return <div className={css.venueBox}>
    <p className={css.small}>Jadwal ruang untuk {when}. Ruang yang terpakai tetap bisa dipilih.</p>
    {rooms.length === 0
      ? <p className={css.small}>Ruang yang dipilih HR/GA sudah tidak ada di denah. Tulis nama ruangnya di atas.</p>
      : <>
        <Segmented<"denah" | "daftar"> label="Tampilan ruang" value={view} onChange={setView} options={[{ value: "denah", label: "Denah" }, { value: "daftar", label: "Daftar" }]} />
        {view === "denah"
          ? <FloorPlan rooms={rooms} selectedId={picked?.id} onPick={pick} pickable={() => true} activeOf={() => true}
            statusOf={(room): PlanStatus => { const status = statusOf(room); return { tone: status.tone, text: status.text }; }}
            label={`Denah kantor, ${when}`} legend={["free", "busy", "selected"]} subtitle="status" showUnplaced={false} otherSpots="plain"
            caption={picked ? <span role="status">{picked.name} dipilih</span> : "Ketuk ruang di denah untuk memilihnya."} />
          : <ul className={css.venueList} aria-label="Ruang dari denah">{rooms.map(room => {
            const status = statusOf(room);
            return <li key={room.id}><button type="button" className={css.venueRow} aria-pressed={picked?.id === room.id} onClick={() => pick(room)}>
              <span className={css.venueText}><strong>{room.name}</strong><span>{roomLine(room)}</span></span>
              <span className={css.venueState} data-tone={status.tone}>{status.text}</span>
            </button></li>;
          })}</ul>}
      </>}
    {picked && pickedStatus?.tone === "busy" && <div className={css.warn} role="status">
      <p className={css.warnTitle}>{picked.name} sudah dipakai pada jam kunjungan:</p>
      <ul className={css.warnList}>{pickedStatus.uses.map(use => <li key={`${use.startsAt}-${use.title}`}>{usageLine(use)}</li>)}</ul>
      <p>Tetap boleh dipilih. Bicarakan dengan pemesannya, atau pilih ruang lain.</p>
    </div>}
    <PlaceChips places={otherPlaces(venues, rooms)} value={value} onPick={onPick} label="Tempat lain" />
  </div>;
}

/** The places typed by HR/GA (outside the plan, or every place before rooms are ticked) as quick picks. */
export function PlaceChips({ places, value, onPick, label = "Pilihan ruang yang diminta" }: { places: string[]; value: string; onPick(name: string): void; label?: string }) {
  if (!places.length) return null;
  return <div className={css.chips} role="group" aria-label={label}>
    {places.map(place => <button key={place} type="button" className={css.chip} aria-pressed={value === place} onClick={() => onPick(value === place ? "" : place)}>{place}</button>)}
  </div>;
}
