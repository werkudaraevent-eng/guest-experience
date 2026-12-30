"use client";

import { dayName, TimelineMonth } from "@/components/pra-wam/TimelineMonth";
import timeline from "@/components/pra-wam/timeline.module.css";

const NONE: never[] = [];

/** Pra WAM's month calendar as Booking Ruangan's date picker: only the days that can be booked open. */
export function MonthPicker({ today, dates, picked, onPick }: { today: string; dates: string[]; picked: string; onPick: (date: string) => void }) {
  return <TimelineMonth entries={NONE} today={today} open={picked} range={{ from: dates[0], to: dates[dates.length - 1] }} day={(date, marks, number) => {
    const open = dates.includes(date);
    return <button key={date} type="button" className={`${timeline.calDay} ${timeline.calDayPick}`} {...marks} disabled={!open} aria-pressed={date === picked}
      aria-label={`${dayName(date)}${date === today ? ", hari ini" : ""}${open ? "" : ", tidak bisa dibooking"}`} onClick={() => onPick(date)}><span>{number}</span></button>;
  }} />;
}
