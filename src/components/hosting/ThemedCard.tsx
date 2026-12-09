"use client";

import type { CSSProperties } from "react";
import { CARD_SLOTS, cardText, messageScale, titleScale, type CardCopy, type CardLayout, type CardTheme, type Slot, type TvPhoto } from "@/lib/hosting/card";
import "@fontsource/crimson-pro/latin-400.css";
import "@fontsource/crimson-pro/latin-400-italic.css";
import "@fontsource/crimson-pro/latin-700.css";
import "@fontsource/crimson-pro/latin-700-italic.css";
import "@fontsource/open-sans/latin-400.css";
import "@fontsource/open-sans/latin-600.css";
import "@fontsource/open-sans/latin-700.css";
import "@fontsource/montserrat/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/pinyon-script/latin-400.css";
import css from "./card.module.css";

/** A CSS length measured on the 1920-wide canvas; the card's own stylesheet turns it into real size. */
const at = (slot: Pick<Slot, "x" | "y" | "w" | "h">) => ({ "--x": slot.x, "--y": slot.y, "--w": slot.w, "--h": slot.h }) as CSSProperties;

/** What an empty slot shows: the same head-and-shoulders the templates were drawn with. */
function Silhouette() {
  return <svg className={css.empty} viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" aria-hidden>
    <rect width="100" height="100" fill="#c9cedb" />
    <ellipse cx="50" cy="38" rx="14" ry="17" fill="#a2a8bb" />
    <rect x="43" y="48" width="14" height="14" fill="#a2a8bb" />
    <path d="M14 100 C14 70 32 61 50 61 C68 61 86 70 86 100 Z" fill="#a2a8bb" />
  </svg>;
}

/**
 * A welcome or thank-you card in one of the signage themes: the art under the photos, the photos in
 * their slots (cropped to fill, around the point that stays in view), the frame and flowers over
 * them, then the words. It fills its parent, which must be 16:9.
 */
export function ThemedCard({ theme, layout, copy, photos = [], label }: { theme: CardTheme; layout: CardLayout; copy: CardCopy; photos?: TvPhoto[]; label?: string }) {
  const text = cardText(theme, layout);
  const slots = CARD_SLOTS[theme][layout];
  const art = `/tv/kartu/${theme}-${layout}`;
  const logo = theme === "corporate" && text.ink === "light" ? "/tv/kartu/pegasus-putih.svg" : "/tv/kartu/pegasus-biru.svg";
  const sizes = { "--ts": titleScale(copy.title), "--ms": messageScale(copy.message) } as CSSProperties;
  const merged = theme === "casual" && layout === "tengah";
  return <section className={css.card} data-theme={theme} data-layout={layout} data-ink={text.ink} aria-label={label ?? copy.title}>
    <div className={css.canvas}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.layer} src={`${art}-bawah.svg`} alt="" aria-hidden />
      {slots.map((box, index) => {
        const photo = photos[index];
        return <div key={index} className={css.slot} style={at(box)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo?.src ? <img src={photo.src} alt="" style={{ objectPosition: `${photo.x}% ${photo.y}%` }} /> : <Silhouette />}
        </div>;
      })}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.layer} src={`${art}-atas.svg`} alt="" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.logo} src={logo} alt="" aria-hidden style={{ "--x": text.logo.x, "--y": text.logo.y, "--h": text.logo.h } as CSSProperties} />
      <div className={css.words} data-align={text.align} style={{ ...at({ x: text.x, y: text.y, w: text.w, h: 0 }), ...sizes }}>
        {theme === "corporate" && <i className={css.bar} aria-hidden />}
        <p className={css.eyebrow}>{copy.eyebrow}</p>
        <h1 className={css.title}>{copy.title}</h1>
        {merged
          ? <p className={css.sub}>{copy.sub}{copy.date && <> · <time>{copy.date}</time></>}</p>
          : <><p className={css.sub}>{copy.sub}</p>{copy.date && <p className={css.date}><time>{copy.date}</time></p>}</>}
        {copy.message && <p className={css.message}>{copy.message}</p>}
      </div>
      <p className={css.footer} data-align={text.footer.align} style={at({ x: text.footer.x, y: text.footer.y, w: 0, h: 0 })}><b>Werkudara</b> Group | werkudara.com</p>
    </div>
  </section>;
}
