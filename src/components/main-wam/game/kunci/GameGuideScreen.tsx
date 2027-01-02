"use client";

import { Lock } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { opensAtOf, type GameLock } from "@/lib/main-wam/kunci";
import { GAME_GUIDES } from "@/lib/main-wam/kunci-panduan";
import { dayTime } from "@/lib/main-wam/peserta/format";
import { useGameWords } from "../useGameWords";
import { LockWatch } from "./LockWatch";
import css from "./kunci.module.css";

/**
 * A locked game (owner, 30 Dec 2026: "terkunci ... mereka hanya bisa baca detail dan contoh mainnya"): when it opens and
 * how it is played, with sample pictures. Nothing of the game itself is read for this screen, so nothing can leak from it.
 */
export function GameGuideScreen({ lock }: { lock: Pick<GameLock, "game" | "reason" | "hours"> }) {
  const guide = GAME_GUIDES[lock.game], opensAt = opensAtOf(lock);
  const { t, known, lang } = useGameWords(lock.game);
  return <ScreenContent>
    <LockWatch game={lock.game} guide opensAt={opensAt} />
    <section className={css.head}>
      <p className={css.state}><Lock aria-hidden />{t("karaoke.lock")}</p>
      <h2 className={css.name}>{known(guide.about)}</h2>
      <p className={css.when}>
        <span>{t(opensAt ? "karaoke.lock.auto" : lock.reason === "panitia" ? "karaoke.lock.held" : "karaoke.lock.later")}</span>
        {opensAt && <b>{dayTime(opensAt, lang)}</b>}
      </p>
    </section>
    <section aria-labelledby="cara-main">
      <h2 id="cara-main" className={css.title}>{t("karaoke.guide")}</h2>
      <ol className={css.steps}>
        {guide.steps.map(({ title, text, image }) => <li key={title}>
          <b>{known(title)}</b>
          <p>{known(text)}</p>
          {image && <figure className={css.shot}>
            {/* eslint-disable-next-line @next/next/no-img-element -- small static pictures under /wam */}
            <img src={image.src} width={image.width} height={image.height} alt={known(image.alt)} loading="lazy" decoding="async" />
            <figcaption>{t("karaoke.guide.sample")}</figcaption>
          </figure>}
        </li>)}
      </ol>
      <p className={css.points}>{known(guide.points)}</p>
    </section>
  </ScreenContent>;
}
