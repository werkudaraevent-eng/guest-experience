"use client";

import { useEffect, useState } from "react";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import days from "@/components/pra-wam/day-rooms.module.css";
import css from "@/components/pra-wam/timeline.module.css";
import { Notice } from "@/components/ui";
import type { OfficeBooking } from "@/lib/booking/rules";
import { dayLabel, type Room } from "@/lib/pra-wam/appraisal";
import { bookingApi } from "@/lib/routes";
import { MonthPicker } from "./MonthPicker";
import { useRoomBooking } from "./RoomBooking";
import { RoomDay } from "./RoomDay";

type Day = { date: string; rooms: Room[]; bookings: OfficeBooking[] };

/**
 * Timeline, as Pra WAM's (30 Des 2026): the month, and beside or under it every room on the day
 * picked with its bookings; Book on a card opens the form on that day and room. The first day comes
 * with the page, another is read when picked, and all are read again after a booking is saved.
 */
export function RoomTimeline({ first, today, dates, departments, now }: { first: Day; today: string; dates: string[]; departments: string[]; now: string }) {
  const { round } = useRoomBooking();
  const [picked, setPicked] = useState(first.date);
  const [startRound] = useState(round);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Day & { key: string }>({ ...first, key: `${first.date}|${startRound}|0` });
  const [error, setError] = useState<{ key: string; text: string } | null>(null);
  const key = `${picked}|${round}|${attempt}`;
  useEffect(() => {
    if (loaded.key === key) return;
    let live = true;
    praWamRequest<{ rooms: Room[]; bookings: OfficeBooking[] }>(bookingApi.day(picked))
      .then(result => { if (live) setLoaded({ ...result.data, date: picked, key }); })
      .catch(problem => { if (live) setError({ key, text: errorText(problem) }); });
    return () => { live = false; };
  }, [key, loaded.key, picked]);

  // The same day read again keeps its cards on screen until the new ones are here.
  const ready = loaded.date === picked;
  return <div className={css.layout}>
    <MonthPicker today={today} dates={dates} picked={picked} onPick={setPicked} />
    <section className={days.day} aria-label={`Ruang ${dayLabel(picked)}`} aria-busy={!ready}>
      <h2 className={days.heading}>{picked === today ? "Hari ini" : "Ruang"} · {dayLabel(picked)}</h2>
      {error?.key === key ? <><Notice tone="error">{error.text}</Notice><button type="button" className="button button--secondary" onClick={() => setAttempt(attempt + 1)}>Coba lagi</button></>
        : ready ? <RoomDay date={picked} rooms={loaded.rooms} bookings={loaded.bookings} departments={departments} now={now} canBook />
        : <p className={days.loading} role="status">Memuat ruang…</p>}
    </section>
  </div>;
}
