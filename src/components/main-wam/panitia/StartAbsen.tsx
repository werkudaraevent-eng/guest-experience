"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, ScanFace } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Button, Segmented, Text, TextField } from "@/components/main-wam/ui";
import { clock as formatClock } from "@/lib/main-wam/i18n";
import { ADHOC_HOURS, adhocSchema, windowOf, type AdhocInput, type TabletSession } from "@/lib/main-wam/panitia/face-tablet";
import { wibTime } from "@/lib/main-wam/rundown";
import css from "./face-tablet.module.css";

/** Sessions to tap; a tap opens the camera for it. `current` is the one the tablet is on, `starting` the one whose camera is opening. */
export function SessionOptions({ sessions, now, label, current, starting, showDay, onPick }: {
  sessions: readonly TabletSession[]; now: number; label: string; current?: string | null; starting?: string | null; showDay?: boolean; onPick: (id: string) => void;
}) {
  const t = useT();
  const { lang } = useLang();
  const said = (session: TabletSession) => {
    const state = windowOf(session, new Date(now));
    const time = formatClock(lang, wibTime(state === "belum" ? session.opens : session.closes));
    return t(state === "buka" ? "tablet.start.until" : state === "belum" ? "tablet.start.opens" : "tablet.start.closed", { time });
  };
  return <ul className={css.sessionList} aria-label={label}>
    {sessions.map(session => {
      const open = windowOf(session, new Date(now)) === "buka";
      return <li key={session.id}>
        <button type="button" className={css.sessionOption} data-open={open || undefined} aria-current={session.id === current ? "true" : undefined} aria-busy={session.id === starting || undefined}
          disabled={!!starting && session.id !== starting} onClick={() => { if (!starting) onPick(session.id); }}>
          <span className={css.sessionText}>
            <strong>{session.title}</strong>
            <small>{[showDay && !session.adhoc ? session.day : null, session.adhoc ? t("tablet.new.kind") : session.time, session.id === starting ? t("tablet.intro.starting") : said(session)].filter(Boolean).join(" · ")}</small>
          </span>
          {session.id === starting ? <LoaderCircle className={css.spin} aria-hidden /> : <ScanFace aria-hidden />}
        </button>
      </li>;
    })}
  </ul>;
}

type Hours = `${(typeof ADHOC_HOURS)[number]}`;

/** Absen dadakan: a name, how long it stays open, and the camera opens. `onStart` answers what went wrong, or null. */
export function NewAbsen({ ready, busy, onStart }: { ready: boolean; busy: boolean; onStart: (input: AdhocInput) => Promise<string | null> }) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [hours, setHours] = useState<Hours>("1");
  const [error, setError] = useState<string | null>(null);
  if (!ready) return <Text variant="body-small" color="2">{t("tablet.new.waiting")}</Text>;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const input = adhocSchema.safeParse({ title, hours: Number(hours) });
    if (!input.success) { setError(t("tablet.new.nameError")); return; }
    setError(null);
    setError(await onStart(input.data));
  }
  return <form className={css.newForm} onSubmit={event => void submit(event)} noValidate>
    <TextField label={t("tablet.new.name")} placeholder={t("tablet.new.example")} value={title} maxLength={80} autoComplete="off" enterKeyHint="go" error={error ?? undefined}
      onChange={event => { setTitle(event.target.value); setError(null); }} />
    <div className={css.field}>
      <span className={css.fieldLabel} aria-hidden>{t("tablet.new.hours")}</span>
      <Segmented<Hours> label={t("tablet.new.hours")} value={hours} onChange={setHours} options={ADHOC_HOURS.map(n => ({ value: `${n}` as Hours, label: t("tablet.new.hour", { n }) }))} />
    </div>
    <Button type="submit" icon={ScanFace} block loading={busy} loadingLabel={t("tablet.intro.starting")}>{t("tablet.new.start")}</Button>
  </form>;
}
