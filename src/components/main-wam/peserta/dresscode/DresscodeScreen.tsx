"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { DRESSCODE_ACTIVITIES, DRESSCODE_PACK, say, type DresscodeActivity, type DresscodeActivityId } from "@/lib/main-wam/dresscode";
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
 * Dresscode dan bawaan (locked prototype, 23 Des 2026): what to bring, a row of chips to each activity, and one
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
  return <>
    <section id={activity.id} className={css.act} aria-labelledby={`dc-${activity.id}`}>
      <p className={css.when}>{say(activity.when, lang)}</p>
      <h2 id={`dc-${activity.id}`} className={css.title}>{title}</h2>
      <span className={css.theme}>{say(activity.theme, lang)}</span>
      <p className={css.desc}>{say(activity.description, lang)}</p>
      <ul className={css.photos} aria-label={t("dresscode.photos", { title })}>
        {activity.photos.map((photo, index) => <li key={photo.src} className={cx(css.photo, photo.wide && css.wide)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- static local photos under /wam, already WebP */}
          <img src={photo.src} width={photo.width} height={photo.height} alt={say(photo.alt, lang)} loading={first && index === 0 ? "eager" : "lazy"} decoding="async" />
          {photo.tag && <span className={cx(css.tag, photo.tag === "do" ? css.tagDo : css.tagDont)}>{t(photo.tag === "do" ? "dresscode.do" : "dresscode.dont")}</span>}
          <span className={css.count} aria-hidden>{`${index + 1}/${total}`}</span>
        </li>)}
      </ul>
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
