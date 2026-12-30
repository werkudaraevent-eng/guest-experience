"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { DRESSCODE_ACTIVITIES, DRESSCODE_DAYS, DRESSCODE_OTHER, DRESSCODE_PACK, say, type DresscodeActivity, type DresscodeActivityId, type DresscodePhoto } from "@/lib/main-wam/dresscode";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { cx } from "@/components/main-wam/ui";
import css from "./dresscode.module.css";

const ids = new Set<string>(DRESSCODE_ACTIVITIES.map(activity => activity.id));
const fromHash = (hash: string): DresscodeActivityId | null => {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  return ids.has(id) ? (id as DresscodeActivityId) : null;
};

/**
 * Dresscode dan bawaan (locked prototype, 23 Des 2026): the outfit highlights (30 Des 2026), what to bring, a row of chips to each activity, and one
 * section per activity (#jalan, #karaoke, #sport, #tb, #award) with its theme, description and photos. Opened from
 * Saya's row, Beranda's card before the event, and "Lihat contoh gaya" in Detail sesi (straight to its section).
 */
export function DresscodeScreen() {
  const t = useT();
  const { lang } = useLang();
  const [current, setCurrent] = useState<DresscodeActivityId>(DRESSCODE_ACTIVITIES[0].id);

  // The chip of the section in the address stays lit (opened at #award, or a chip tapped).
  useEffect(() => {
    const follow = () => { const id = fromHash(window.location.hash); if (id) setCurrent(id); };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  return <ScreenContent>
    <p className={css.lead}>{t("dresscode.lead")}</p>

    <section className={css.card} aria-labelledby="dc-days">
      <h2 id="dc-days" className={css.eyebrow}>{t("dresscode.days")}</h2>
      <dl className={css.days}>
        {DRESSCODE_DAYS.map(item => <div key={item.day.id}><dt>{say(item.day, lang)}</dt><dd>{say(item.outfit, lang)}</dd><dd className={css.note}>{say(item.detail, lang)}</dd></div>)}
      </dl>
      <p className={css.note}>{say(DRESSCODE_OTHER, lang)}</p>
    </section>

    <section className={css.card} aria-labelledby="dc-pack">
      <h2 id="dc-pack" className={css.eyebrow}>{t("dresscode.pack")}</h2>
      <ul className={css.pack}>
        {DRESSCODE_PACK.map(item => <li key={item.text.id} className={cx(item.must && css.must)}>{say(item.text, lang)}</li>)}
      </ul>
      <p className={css.note}>{t("dresscode.packNote")}</p>
    </section>

    <nav className={css.jump} aria-label={t("dresscode.jump")}>
      {DRESSCODE_ACTIVITIES.map(activity => <a key={activity.id} href={`#${activity.id}`} aria-current={current === activity.id ? "true" : undefined}
        onClick={() => setCurrent(activity.id)}>{say(activity.chip, lang)}</a>)}
    </nav>

    {DRESSCODE_ACTIVITIES.map((activity, index) => <ActivitySection key={activity.id} activity={activity} first={index === 0} last={index === DRESSCODE_ACTIVITIES.length - 1} />)}
  </ScreenContent>;
}

function ActivitySection({ activity, first, last }: { activity: DresscodeActivity; first: boolean; last: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const title = say(activity.title, lang);
  const total = activity.photos.length;
  const [open, setOpen] = useState<number | null>(null);
  return <>
    <section id={activity.id} className={css.act} aria-labelledby={`dc-${activity.id}`}>
      <p className={css.when}>{say(activity.when, lang)}</p>
      <h2 id={`dc-${activity.id}`} className={css.title}>{title}</h2>
      <span className={css.theme}>{say(activity.theme, lang)}</span>
      <p className={css.desc}>{say(activity.description, lang)}</p>
      {/* Each photo whole (its own shape, nothing cut off); a tap opens it large (owner, 24 Dec 2026). */}
      <ul className={css.photos} aria-label={t("dresscode.photos", { title })}>
        {activity.photos.map((photo, index) => <li key={photo.src} className={cx(css.photo, photo.wide && css.wide)} style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
          <button type="button" className={css.photoButton} onClick={() => setOpen(index)} aria-haspopup="dialog" aria-label={t("dresscode.view.open", { n: index + 1, total })}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static local photos under /wam, already WebP */}
            <img src={photo.src} width={photo.width} height={photo.height} alt={say(photo.alt, lang)} loading={first && index === 0 ? "eager" : "lazy"} decoding="async" />
          </button>
          {photo.tag && <span className={cx(css.tag, photo.tag === "do" ? css.tagDo : css.tagDont)}>{t(photo.tag === "do" ? "dresscode.do" : "dresscode.dont")}</span>}
          <span className={css.count} aria-hidden>{`${index + 1}/${total}`}</span>
        </li>)}
      </ul>
      {open !== null && <PhotoView photos={activity.photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
      {activity.ai && <p className={css.note}>{t("dresscode.aiNote")}</p>}
      {activity.steps && <div className={css.card}>
        <h3 className={css.eyebrow}>{t("dresscode.steps")}</h3>
        <ol className={css.list}>
          {activity.steps.map((step, index) => <li key={step.id}><span className={cx(css.mark, css.markDo)} aria-hidden>{index + 1}</span><span>{say(step, lang)}</span></li>)}
        </ol>
      </div>}
      {activity.avoid && <div className={css.card}>
        <h3 className={cx(css.eyebrow, css.eyebrowNo)}>{t("dresscode.avoid")}</h3>
        <ul className={css.list}>
          {activity.avoid.map(item => <li key={item.id}><span className={cx(css.mark, css.markDont)} aria-hidden><X /></span><span>{say(item, lang)}</span></li>)}
        </ul>
      </div>}
    </section>
    {!last && <hr className={css.rule} />}
  </>;
}

/** One photo large over the screen, whole: close, previous and next (arrow keys too); Escape closes (native dialog). */
function PhotoView({ photos, index, onIndex, onClose }: { photos: readonly DresscodePhoto[]; index: number; onIndex: (index: number) => void; onClose: () => void }) {
  const t = useT();
  const { lang } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  const photo = photos[index];
  const many = photos.length > 1;
  const go = (step: number) => onIndex((index + step + photos.length) % photos.length);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
    return () => { if (dialog?.open) dialog.close?.(); };
  }, []);
  return <dialog ref={ref} className={css.view} aria-label={say(photo.alt, lang)} onClose={onClose} onCancel={onClose}
    onKeyDown={event => { if (!many) return; if (event.key === "ArrowLeft") go(-1); if (event.key === "ArrowRight") go(1); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- static local photos under /wam, already WebP */}
    <img className={css.viewImage} src={photo.src} width={photo.width} height={photo.height} alt={say(photo.alt, lang)} />
    <button type="button" className={cx(css.viewButton, css.viewClose)} onClick={onClose} aria-label={t("dresscode.view.close")}><X aria-hidden /></button>
    {many && <>
      <button type="button" className={cx(css.viewButton, css.viewPrev)} onClick={() => go(-1)} aria-label={t("dresscode.view.prev")}><ChevronLeft aria-hidden /></button>
      <button type="button" className={cx(css.viewButton, css.viewNext)} onClick={() => go(1)} aria-label={t("dresscode.view.next")}><ChevronRight aria-hidden /></button>
      <span className={css.viewCount} aria-live="polite">{`${index + 1}/${photos.length}`}</span>
    </>}
  </dialog>;
}
