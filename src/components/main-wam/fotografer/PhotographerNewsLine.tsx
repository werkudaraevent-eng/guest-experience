"use client";

import { useSyncExternalStore } from "react";
import { useT } from "@/components/main-wam/i18n";
import { Button } from "@/components/main-wam/ui";
import { noteChange } from "@/lib/main-wam/changes";
import { photographerSeenCookie } from "@/lib/main-wam/fotografer/seen";
import type { PhotographerNews } from "@/lib/main-wam/fotografer/types";
import { mainWamPath } from "@/lib/routes";
import css from "./photographer-news.module.css";

/** The mark of this visit: a Beranda kept from before the tab was opened (KeepScreen) leaves its line out at once. */
let seenAt = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The Fotografer tab showed every photo the server had at `readAt`. */
export function markPhotographerSeen(readAt: string): void {
  const at = Date.parse(readAt);
  if (!Number.isFinite(at) || at <= seenAt) return;
  seenAt = at;
  try { document.cookie = photographerSeenCookie(at, location.protocol === "https:"); } catch { /* cookies off: until the app is closed */ }
  noteChange("POST");
  listeners.forEach(listener => listener());
}

/** Tests only. */
export const forgetPhotographerSeen = () => { seenAt = 0; };

/** In the Momen card on Beranda: how many photos the photographers added since this phone last looked, and the way straight to them. */
export function PhotographerNewsLine({ news }: { news: PhotographerNews | null }) {
  const t = useT();
  const mark = useSyncExternalStore(subscribe, () => seenAt, () => 0);
  if (!news || Date.parse(news.newest) <= mark) return null;
  const text = t("fotografer.news.text", { n: news.more ? `${news.count}+` : news.count });
  return <section className={css.line} aria-label={text}>
    {news.thumbs.length > 0 && <span className={css.thumbs} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
      {news.thumbs.map(thumb => <img key={thumb} src={thumb} alt="" width={44} height={44} decoding="async" />)}
    </span>}
    <p className={css.text}>{text}</p>
    <Button variant="tonal" size="m" href={mainWamPath.gallery("fotografer")} aria-label={t("fotografer.news.open")}>{t("ui.see")}</Button>
  </section>;
}
