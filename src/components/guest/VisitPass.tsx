"use client";

import { Clock3, MapPin } from "lucide-react";
import type { EventRecord } from "@/lib/types";
import type { Lang } from "@/lib/wording";
import { TimeRange } from "./InvitationHero";
import { useWording } from "./language";
import styles from "./visit-pass.module.css";

/*
 * The compact visit's two personal pieces (Hosting's guest page, 9 Dec 2026): the host's welcome note, and the visit as a pass: the day set large on the left, the time and the place on the right,
 * a dashed fold between them. Pure markup, no motion of its own.
 */

/** The welcome as a short note signed by the host: a serif line beside a thin brass rule, then who wrote it. */
export function HostNote({ host, text }: { host: string; text: string }) {
  return <figure className={styles.note}>
    <blockquote className={styles.noteText}>{text}</blockquote>
    <figcaption className={styles.noteSign}>{host ? `${host} dan tim Werkudara` : "Tim Werkudara"}</figcaption>
  </figure>;
}

export function VisitPass({ event, lang }: { event: EventRecord; lang: Lang }) {
  const { t } = useWording();
  const parts = event.starts_at ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { timeZone: event.timezone, day: "numeric", month: "long", weekday: "long", year: "numeric" }).formatToParts(new Date(event.starts_at)) : [];
  const of = (type: string) => parts.find(part => part.type === type)?.value ?? "";
  return <div className={styles.pass} data-preview-field="starts_at ends_at timezone venue_name address">
    <div className={styles.day}>
      {event.starts_at ? <>
        <span className={styles.weekday}>{of("weekday")}</span>
        <span className={styles.number}>{of("day")}</span>
        <span className={styles.month}>{of("month")} {of("year")}</span>
      </> : <span className={styles.month}>{t("hero.date.empty")}</span>}
    </div>
    <div className={styles.details}>
      <p><Clock3 size={18} aria-hidden="true" /> <span><TimeRange start={event.starts_at} end={event.ends_at} timezone={event.timezone} /></span></p>
      <p><MapPin size={18} aria-hidden="true" /> <span>{event.venue_name || t("hero.place.empty")}{event.address && <small>{event.address}</small>}</span></p>
    </div>
  </div>;
}
