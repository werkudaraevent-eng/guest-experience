"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Pill } from "@/components/console";
import { GROUP_SIZE, sizeNote, sizeState } from "@/lib/main-wam/admin/group-moves";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import own from "./kelompok-admin.module.css";

/* Small pieces of Admin WAM 2026 → Kelompok shared by the page and its sheets. */

/** The full name, or what to say for someone Data karyawan no longer lists as active. */
export const nameOf = (people: ReadonlyMap<string, AdminPerson>, id: string) => people.get(id)?.fullName ?? "Bukan karyawan aktif";

/** By full name, Indonesian order. */
export const byName = (a: AdminPerson, b: AdminPerson) => a.fullName.localeCompare(b.fullName, "id");

/** The size as a row of seven slots (the most a kelompok holds), filled one per person: it reads at a glance, and the words beside it say the same. */
export function SizeMeter({ size }: { size: number }) {
  const slots = Math.max(GROUP_SIZE.max, size);
  return <span className={`${own.meter} ${sizeState(size) === "pas" ? "" : own.meterWarn}`} aria-hidden>
    {Array.from({ length: slots }, (_, index) => <span key={index} className={`${own.pip} ${index < size ? own.pipOn : ""}`} />)}
  </span>;
}

/** "6 orang", the slots, and "Di bawah 5" or "Di atas 7" when the size is outside the range. */
export function SizeCell({ size }: { size: number }) {
  const note = sizeNote(size);
  return <span className={own.sizeCell}>
    <span className={own.sizeLine}><strong>{size}</strong><span>orang</span>{note && <Pill tone="warn">{note}</Pill>}</span>
    <SizeMeter size={size} />
  </span>;
}

/**
 * A short message that goes away by itself (a save worked). Errors do not use it: they stay on the
 * page and in the sheet until the next action.
 */
export function useToastLine(ms = 3500, first: string | null = null): [string | null, (text: string) => void] {
  // `first` is shown from the start and stays until the next message (the dev preview shows it that way).
  const [text, setText] = useState<string | null>(first);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = useCallback((next: string) => {
    clearTimeout(timer.current);
    setText(next);
    timer.current = setTimeout(() => setText(null), ms);
  }, [ms]);
  return [text, show];
}

export function ToastLine({ text }: { text: string | null }) {
  return <div className={own.toastHost} role="status" aria-live="polite">
    {text && <p className={own.toast}><CheckCircle2 size={20} aria-hidden />{text}</p>}
  </div>;
}

/** The table of kelompok while it is read again: a block where each row will be. */
export function KelompokSkeleton() {
  return <div className={own.tableWrap} role="status" aria-busy="true">
    <span className={own.srOnly}>Memuat kelompok</span>
    <div aria-hidden>
      {Array.from({ length: 11 }, (_, index) => <div key={index} className={own.skelRow}>
        <span className={own.skelBar} />
        <span className={own.skelBar} />
        <span className={`${own.skelBar} ${own.skelStat}`} />
        <span className={own.skelBar} />
        <span className={own.skelBar} />
      </div>)}
    </div>
  </div>;
}
