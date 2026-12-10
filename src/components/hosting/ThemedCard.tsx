"use client";

import type { CSSProperties } from "react";
import { BIRTHDAY_SLOTS, BIRTHDAY_TEXT, birthdayLayout, birthdayNameScale, birthdayWishScale, CARD_SLOTS, cardText, companyScale, messageScale, titleScale, type BirthdayLayout, type CardCopy, type CardLayout, type CardTheme, type Slot, type TvPhoto } from "@/lib/hosting/card";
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
 * them, then the words: the name (largest), the company, the message, then the small subtitle and
 * (on the thanks) the date. It fills its parent, which must be 16:9.
 */
export function ThemedCard({ theme, layout, copy, photos = [], label }: { theme: CardTheme; layout: CardLayout; copy: CardCopy; photos?: TvPhoto[]; label?: string }) {
  const text = cardText(theme, layout);
  const slots = CARD_SLOTS[theme][layout];
  const art = `/tv/kartu/${theme}-${layout}`;
  const logo = theme === "corporate" && text.ink === "light" ? "/tv/kartu/pegasus-putih.svg" : "/tv/kartu/pegasus-biru.svg";
  const sizes = { "--ts": titleScale(copy.title), "--cs": companyScale(copy.company), "--ms": messageScale(copy.message) } as CSSProperties;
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
        {copy.company && <p className={css.company}>{copy.company}</p>}
        {copy.message && <p className={css.message}>{copy.message}</p>}
        {merged
          ? <p className={css.sub}>{copy.sub}{copy.date && <> · <time>{copy.date}</time></>}</p>
          : <><p className={css.sub}>{copy.sub}</p>{copy.date && <p className={css.date}><time>{copy.date}</time></p>}</>}
      </div>
      <p className={css.footer} data-align={text.footer.align} style={at({ x: text.footer.x, y: text.footer.y, w: 0, h: 0 })}><b>Werkudara</b> Group | werkudara.com</p>
    </div>
  </section>;
}

/**
 * The birthday card: the person's photo stands exactly where the templates draw the silhouette
 * (a cut-out person fills it from the top, any other photo is cropped to it around its focal point),
 * with the name, the day, "Birthday" in script, the greeting and the wish around it. Each person
 * always gets the same one of three layouts. Fills its parent, which must be 16:9.
 */
export function BirthdayCard({ name, call, day, month, wish, photo, cut, layout = birthdayLayout(name) }: { name: string; call: string; day: string; month: string; wish: string; photo: string; cut: boolean; layout?: BirthdayLayout }) {
  const text = BIRTHDAY_TEXT[layout];
  const box = BIRTHDAY_SLOTS[layout];
  const art = `/tv/kartu/ultah-${layout}`;
  const sizes = { "--ts": birthdayNameScale(name), "--ms": birthdayWishScale(wish) } as CSSProperties;
  const align = (value: string) => value as "left" | "right" | "center";
  return <section className={css.card} data-theme="casual" data-bl={layout} aria-label={`Ucapan ulang tahun untuk ${name}`}>
    <div className={css.canvas} style={sizes}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.layer} src={`${art}-bawah.svg`} alt="" aria-hidden />
      <div className={css.person} data-cut={cut || undefined} data-photo={photo ? "" : undefined} style={at(box)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo || "/tv/kartu/siluet.png"} alt="" referrerPolicy="no-referrer" />
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.layer} src={`${art}-atas.svg`} alt="" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.logo} src="/tv/kartu/pegasus-biru.svg" alt="" aria-hidden style={{ "--x": text.logo.x, "--y": text.logo.y, "--h": text.logo.h } as CSSProperties} />
      <div className={css.bName} data-align={align(text.name.align)} style={at({ ...text.name, h: 0 })}>
        <h1>{name}</h1>
        <p className={css.script} aria-hidden>Birthday</p>
      </div>
      {day && <p className={css.bDate} data-align={align(text.date.align)} style={at({ ...text.date, h: 0 })}><strong>{day}</strong><span>{month}</span></p>}
      <div className={css.bWish} data-align={align(text.wish.align)} style={at({ ...text.wish, h: 0 })}>
        <h2>Happy Birthday, {call}</h2>
        <p>{wish}</p>
      </div>
      <p className={css.footer} data-align={text.footer.align} style={at({ x: text.footer.x, y: text.footer.y, w: 0, h: 0 })}><b>Werkudara</b> Group | werkudara.com</p>
    </div>
  </section>;
}
