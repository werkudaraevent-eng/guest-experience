"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useToast, type ToastInput } from "@/components/main-wam/ui";
import { PanitiaApiContext, type PanitiaApi } from "@/components/main-wam/panitia/api";
import type { AttendeeRow } from "@/lib/main-wam/panitia/attendance";
import { announcePeople } from "./sample";

/*
 * Dev-preview only: a stand-in for the panitia API, so every button can be pressed without a
 * server (answers after a short wait, like a phone on hotel Wi-Fi). `toast` shows one toast on load,
 * for a status that is a toast in the prototype.
 */
const wait = () => new Promise(resolve => setTimeout(resolve, 350));

export function PreviewApi({ rows = [], toast, children }: { rows?: AttendeeRow[]; toast?: ToastInput; children: ReactNode }) {
  const store = useRef(rows);
  const toasts = useToast();
  const api = useMemo<PanitiaApi>(() => ({
    changeSession: async (_id, input) => { await wait(); return { changed: 1, notified: input.notify, recipients: input.notify ? 122 : 0, versions: {} }; },
    silent: async () => { await wait(); },
    attendance: async () => ({ rows: store.current }),
    setPresent: async (_sessionId, input) => {
      await wait();
      store.current = store.current.map(row => row.id !== input.employeeId ? row : input.present ? { ...row, checkedInAt: new Date().toISOString(), method: "manual" } : { ...row, checkedInAt: null, method: null });
      return { rows: store.current };
    },
    announce: async input => {
      await wait();
      // What the real server would say: everyone in the bell, the phones of those who have one (a fifth of them fail), the rest only in the bell.
      const ids = new Set(announcePeople.map(person => person.id));
      const to = input.audience.type === "orang" ? announcePeople.filter(person => input.audience.type === "orang" && input.audience.ids.includes(person.id))
        : input.audience.type === "departemen" ? announcePeople.filter(person => input.audience.type === "departemen" && input.audience.departments.includes(person.department))
        : input.audience.type === "panitia" ? announcePeople.filter(person => person.panitia) : announcePeople.filter(person => ids.has(person.id));
      const phones = to.filter(person => person.phone);
      const failed = Math.floor(phones.length / 12);
      return { id: `00000000-0000-4000-8050-${String(Date.now() % 1e12).padStart(12, "0")}`, count: to.length, audience: input.audience.type === "orang" ? `${to.length} orang pilihan` : "Semua peserta",
        delivery: { sent: phones.length + Math.floor(phones.length / 3) - failed, failed, removed: 0, people: to.length, withoutPhone: to.filter(person => !person.phone).map(person => person.id), ready: true, dropped: 0 } };
    },
    announceTest: async () => { await wait(); return { sent: 1, failed: 0, phones: 1 }; },
    unpin: async () => { await wait(); },
    removeAnnouncement: async () => { await wait(); },
    moderate: async () => { await wait(); },
    refresh: () => undefined,
    navigate: () => undefined,
  }), []);
  const shown = useRef(false);
  useEffect(() => {
    if (toast && !shown.current) { shown.current = true; toasts.show({ duration: 600_000, ...toast }); }
  }, [toast, toasts]);
  return <PanitiaApiContext.Provider value={api}>{children}</PanitiaApiContext.Provider>;
}
