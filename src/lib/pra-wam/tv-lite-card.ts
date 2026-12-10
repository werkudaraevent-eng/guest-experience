import {
  BIRTHDAY_SLOTS, BIRTHDAY_TEXT, birthdayLayout, birthdayNameScale, birthdayWishScale, BIRTHDAY_NAME_SCALES, BIRTHDAY_WISH_SCALES, CARD_SLOTS, cardText, COMPANY_SCALES, companyScale, MESSAGE_SCALES, messageScale, TITLE_SCALES, titleScale,
  type CardCopy, type TvCard,
} from "@/lib/hosting/card";
import type { TvBirthday } from "./tv";

/*
 * The themed welcome, thank-you and birthday cards for old TVs (9 Dec 2026): the same art and
 * measures as the board's (hosting/ThemedCard.tsx), written as plain HTML a 2015 browser reads.
 * No grid, no custom properties, no container units, no min(): the card is a box of 16:9 sized
 * in vh (or in vw on a screen narrower than 16:9), every part sits by percent of that box, and
 * every size is a canvas pixel of the 1920-wide template turned into vh or vw. The fonts are the
 * board's, from /tv/kartu/fonts, with Georgia behind them.
 */

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (value: number) => String(Math.round(value * 1000) / 1000);
const pct = (value: number, of: number) => `${num(value / of * 100)}%`;
const x = (value: number) => pct(value, 1920);
const y = (value: number) => pct(value, 1080);

const place = (box: { x: number; y: number; w?: number; h?: number }) => `left:${x(box.x)};top:${y(box.y)}${box.w ? `;width:${x(box.w)}` : ""}${box.h ? `;height:${y(box.h)}` : ""}`;
const align = (value: string) => value === "center" ? "center" : value === "right" ? "right" : "left";
const index = (scale: number, scales: readonly number[]) => Math.max(0, scales.indexOf(scale));

/** The fonts, loaded from the site; Georgia stands in until they arrive or where they cannot. */
const face = (family: string, weight: number, style: string, file: string) => `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url(/tv/kartu/fonts/${file}.woff2) format('woff2')}`;
const FONTS = [
  face("Crimson Pro", 400, "italic", "crimson-pro-latin-400-italic"), face("Crimson Pro", 700, "normal", "crimson-pro-latin-700-normal"), face("Crimson Pro", 700, "italic", "crimson-pro-latin-700-italic"),
  face("Open Sans", 400, "normal", "open-sans-latin-400-normal"), face("Open Sans", 600, "normal", "open-sans-latin-600-normal"), face("Open Sans", 700, "normal", "open-sans-latin-700-normal"),
  face("Montserrat", 600, "normal", "montserrat-latin-600-normal"), face("Montserrat", 700, "normal", "montserrat-latin-700-normal"), face("Pinyon Script", 400, "normal", "pinyon-script-latin-400-normal"),
].join("");

/** A canvas pixel, in the screen's unit: vh when the card is the screen's height, vw when it is the screen's width. */
const pxOf = (unit: "vh" | "vw") => (value: number) => `${num(value * (unit === "vh" ? 100 / 1080 : 100 / 1920))}${unit}`;

const SERIF = "'Crimson Pro',Georgia,'Times New Roman',serif";
const SANS = "'Open Sans',Arial,Helvetica,sans-serif";
const MONT = "Montserrat,'Open Sans',Arial,Helvetica,sans-serif";
const SCRIPT = "'Pinyon Script','Brush Script MT',cursive";

function rules(unit: "vh" | "vw"): string {
  const p = pxOf(unit);
  const box = unit === "vh" ? ".lbox{width:177.778vh;height:100vh;margin:-50vh 0 0 -88.889vh}" : ".lbox{width:100vw;height:56.25vw;margin:-28.125vw 0 0 -50vw}";
  const scaled = (selector: string, scales: readonly number[], base: number, rest: string) => scales.map((scale, at) => `${selector}.s${at}{font-size:${p(base * scale)};${rest}}`).join("");
  return box
    + `.lwords p,.lwords h1,.lwords h2,.lwords i{margin:0}.lfoot{font:400 ${p(22)}/1.2 ${SANS}}.llogo{height:auto}`
    // Corporate
    + `.lbox[data-theme=corporate] .lbar{display:block;width:${p(96)};height:${p(8)};margin-bottom:${p(38)};background-color:#f2b84b}`
    + `.lbox[data-theme=corporate] .le{margin-bottom:${p(22)};font:600 ${p(20)}/1.2 ${MONT};letter-spacing:.22em;text-transform:uppercase;color:#1b3a9e}`
    + `.lbox[data-theme=corporate][data-ink=light] .le{color:#f2b84b}`
    + scaled(".lbox[data-theme=corporate] .lt", TITLE_SCALES, 76, `margin-bottom:${p(24)};font-family:${MONT};font-weight:700;line-height:.98;color:#10225c`)
    + `.lbox[data-theme=corporate][data-ink=light] .lt{color:#ffffff}`
    + scaled(".lbox[data-theme=corporate] .lc", COMPANY_SCALES, 34, `margin-bottom:${p(28)};font-family:${MONT};font-weight:600;line-height:1.25;color:#10225c`)
    + `.lbox[data-theme=corporate][data-ink=light] .lc{color:#ffffff}`
    + scaled(".lbox[data-theme=corporate] .lm", MESSAGE_SCALES, 27, `margin-bottom:${p(36)};font-family:${SANS};font-weight:400;line-height:1.5;color:#3b4a7c`)
    + `.lbox[data-theme=corporate] .lsub{margin-bottom:${p(6)};font:600 ${p(19)}/1.3 ${MONT};letter-spacing:.14em;text-transform:uppercase;color:#3b4a7c}`
    + `.lbox[data-theme=corporate] .ld{font:400 ${p(26)}/1.3 ${SANS};color:#3b4a7c}`
    + `.lbox[data-theme=corporate][data-ink=light] .lsub,.lbox[data-theme=corporate][data-ink=light] .ld,.lbox[data-theme=corporate][data-ink=light] .lm{color:#dfe5f5}`
    + `.lbox[data-theme=corporate] .lfoot{color:#10225c}.lbox[data-theme=corporate][data-ink=light] .lfoot{color:#ffffff}`
    // Casual
    + `.lbox[data-theme=casual] .le{margin-bottom:${p(-6)};font:400 ${p(112)}/1 ${SCRIPT};color:#1b3fa0}.lbox[data-theme=casual][data-layout=tengah] .le{font-size:${p(84)}}`
    + scaled(".lbox[data-theme=casual] .lt", TITLE_SCALES, 86, `margin-bottom:${p(18)};font-family:${SERIF};font-weight:700;line-height:1.06;color:#111111`)
    + scaled(".lbox[data-theme=casual][data-layout=tengah] .lt", TITLE_SCALES, 60, `margin-bottom:${p(8)}`)
    + scaled(".lbox[data-theme=casual] .lc", COMPANY_SCALES, 40, `margin-bottom:${p(26)};font-family:${SERIF};font-style:italic;font-weight:700;line-height:1.2;color:#1b3fa0`)
    + scaled(".lbox[data-theme=casual][data-layout=tengah] .lc", COMPANY_SCALES, 32, `margin-bottom:${p(8)}`)
    + scaled(".lbox[data-theme=casual] .lm", MESSAGE_SCALES, 30, `margin-bottom:${p(32)};font-family:${SERIF};font-style:italic;font-weight:400;line-height:1.45;color:#464646`)
    + scaled(".lbox[data-theme=casual][data-layout=tengah] .lm", MESSAGE_SCALES, 25, `margin-bottom:${p(10)}`)
    + `.lbox[data-theme=casual] .lsub{margin-bottom:${p(6)};font:600 ${p(18)}/1.3 ${SANS};letter-spacing:.2em;text-transform:uppercase;color:#1b3fa0}`
    + `.lbox[data-theme=casual] .ld{font:italic 700 ${p(26)}/1.3 ${SERIF};color:#111111}`
    + `.lbox[data-theme=casual] .lfoot{color:#111111}`
    // Birthday
    + scaled(".bname h1", BIRTHDAY_NAME_SCALES, 90, `font-family:${SERIF};font-weight:700;line-height:1.02;color:#111111`)
    + `.bname .lscript{margin-top:${p(-6)};font:400 ${p(104)}/1.1 ${SCRIPT};color:#1b3fa0}`
    + `.bdate{display:block;font-family:${SERIF};color:#111111;line-height:1}.bdate strong{display:block;font-size:${p(112)};font-weight:700}.bdate span{display:block;font-size:${p(42)};font-weight:400;letter-spacing:.14em}`
    + `.lbox[data-bl=klasik] .bdate span{margin-top:${p(-8)}}`
    + `.lbox[data-bl=simetris] .bdate strong{font-size:${p(96)};color:#1b3fa0}`
    + `.lbox[data-bl=editorial] .bdate strong{font-size:${p(250)};line-height:.82;color:#1b3fa0}.lbox[data-bl=editorial] .bdate span{margin-top:${p(6)};font-size:${p(46)};letter-spacing:.34em}`
    + `.bwish h2{margin-bottom:${p(10)};font:italic 700 ${p(36)}/1.25 ${SERIF};color:#111111}`
    + scaled(".bwish p", BIRTHDAY_WISH_SCALES, 30, `font-family:${SERIF};font-style:italic;font-weight:400;line-height:1.45;color:#464646`);
}

/** The cards' stylesheet: fonts, the unit of the screen's height, then the unit of its width where the screen is narrower than 16:9. */
export const LITE_CARD_CSS = FONTS
  + ".lcard{background-color:#ffffff}.lcard[data-theme=casual]{background-color:#e6e6e1}.lcard[data-theme=corporate]{background-color:#0f2259}"
  + ".lbox{position:absolute;top:50%;left:50%;overflow:hidden;background-color:#ffffff}.lbox[data-theme=casual]{background:#e6e6e1 url(/tv/kartu/kertas.jpg) center center;background-size:cover}"
  + ".lart{position:absolute;top:0;left:0;display:block;width:100%;height:100%}"
  + ".lslot,.lperson{position:absolute;overflow:hidden}.lslot{background-color:#c9cedb}.lslot img,.lperson img{position:absolute;top:0;left:0;display:block;width:100%;height:100%;object-fit:cover}"
  + ".lperson img{object-position:50% 22%}.lperson[data-photo] img{-webkit-mask-image:url(/tv/kartu/siluet.png);-webkit-mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-image:url(/tv/kartu/siluet.png);mask-size:100% 100%;mask-repeat:no-repeat}"
  + ".lperson[data-cut] img{-webkit-mask-image:none;mask-image:none;object-fit:contain;object-position:50% 100%}.lperson{overflow:visible}"
  + ".llogo{position:absolute;display:block}.lwords,.bname,.bdate,.bwish{position:absolute}.lfoot{position:absolute;margin:0;white-space:nowrap}.lfoot b{font-weight:700}"
  + ".lwords h1,.lwords .lc,.lwords .lm,.bname h1{word-wrap:break-word}"
  + rules("vh") + `@media (max-aspect-ratio:16/9){${rules("vw")}}`;

/** The words of the card; names are set as they are, only smaller as they grow. */
function words(theme: "casual" | "corporate", layout: string, copy: CardCopy, text: ReturnType<typeof cardText>): string {
  const merged = theme === "casual" && layout === "tengah";
  const t = index(titleScale(copy.title), TITLE_SCALES), c = index(companyScale(copy.company), COMPANY_SCALES), m = index(messageScale(copy.message), MESSAGE_SCALES);
  return `<div class="lwords" style="${place({ x: text.x, y: text.y, w: text.w })};text-align:${align(text.align)}">`
    + (theme === "corporate" ? '<i class="lbar"></i>' : "")
    + `<p class="le">${esc(copy.eyebrow)}</p><h1 class="lt s${t}">${esc(copy.title)}</h1>`
    + (copy.company ? `<p class="lc s${c}">${esc(copy.company)}</p>` : "")
    + (copy.message ? `<p class="lm s${m}">${esc(copy.message)}</p>` : "")
    + (merged ? `<p class="lsub">${esc(copy.sub)}${copy.date ? ` · ${esc(copy.date)}` : ""}</p>` : `<p class="lsub">${esc(copy.sub)}</p>${copy.date ? `<p class="ld">${esc(copy.date)}</p>` : ""}`)
    + "</div>";
}

const footer = (box: { x: number; y: number; align: string }) => box.align === "center"
  ? `<p class="lfoot" style="left:0;width:100%;top:${y(box.y)};text-align:center"><b>Werkudara</b> Group | werkudara.com</p>`
  : `<p class="lfoot" style="${place(box)}"><b>Werkudara</b> Group | werkudara.com</p>`;

/** A welcome or thank-you card in a signage theme, for an old TV: its words (cardCopy / boardCardCopy) in the board's order. */
export function liteThemedCardHtml(card: TvCard, copy: CardCopy): string {
  const text = cardText(card.theme, card.layout);
  const art = `/tv/kartu/${card.theme}-${card.layout}`;
  const logo = card.theme === "corporate" && text.ink === "light" ? "/tv/kartu/pegasus-putih.svg" : "/tv/kartu/pegasus-biru.svg";
  const slots = CARD_SLOTS[card.theme][card.layout].map((slot, at) => {
    const photo = card.photos[at];
    return `<div class="lslot" style="${place({ x: slot.x, y: slot.y, w: slot.w, h: slot.h })}">${photo?.src ? `<img src="${esc(photo.src)}" alt="" style="object-position:${num(photo.x)}% ${num(photo.y)}%">` : '<img src="/tv/kartu/siluet.png" alt="" style="object-fit:contain;object-position:50% 100%">'}</div>`;
  }).join("");
  return `<div class="slide lcard" data-item="sambutan" data-theme="${card.theme}"><div class="lbox" data-theme="${card.theme}" data-layout="${card.layout}" data-ink="${text.ink}">`
    + `<img class="lart" src="${art}-bawah.svg" alt="">${slots}<img class="lart" src="${art}-atas.svg" alt="">`
    + `<img class="llogo" src="${logo}" alt="" style="${place({ x: text.logo.x, y: text.logo.y })};height:${pct(text.logo.h, 1080)}">`
    + words(card.theme, card.layout, copy, text) + footer(text.footer) + "</div></div>";
}

/** A birthday card for an old TV: the person in the silhouette's place, the name, the day, the greeting and the wish. */
export function liteBirthdayHtml(birthday: TvBirthday): string {
  const layout = birthdayLayout(birthday.name);
  const text = BIRTHDAY_TEXT[layout], slot = BIRTHDAY_SLOTS[layout];
  const art = `/tv/kartu/ultah-${layout}`;
  const n = index(birthdayNameScale(birthday.name), BIRTHDAY_NAME_SCALES), w = index(birthdayWishScale(birthday.wish), BIRTHDAY_WISH_SCALES);
  const person = `<div class="lperson"${birthday.photo ? " data-photo" : ""}${birthday.photo && birthday.cut ? " data-cut" : ""} style="${place({ x: slot.x, y: slot.y, w: slot.w, h: slot.h })}"><img src="${esc(birthday.photo || "/tv/kartu/siluet.png")}" alt=""></div>`;
  return `<div class="slide lcard" data-item="ultah" data-theme="casual"><div class="lbox" data-theme="casual" data-bl="${layout}">`
    + `<img class="lart" src="${art}-bawah.svg" alt="">${person}<img class="lart" src="${art}-atas.svg" alt="">`
    + `<img class="llogo" src="/tv/kartu/pegasus-biru.svg" alt="" style="${place({ x: text.logo.x, y: text.logo.y })};height:${pct(text.logo.h, 1080)}">`
    + `<div class="bname" style="${place({ x: text.name.x, y: text.name.y, w: text.name.w })};text-align:${align(text.name.align)}"><h1 class="s${n}">${esc(birthday.name)}</h1><p class="lscript">Birthday</p></div>`
    + (birthday.day ? `<p class="bdate" style="${place({ x: text.date.x, y: text.date.y, w: text.date.w })};margin:0;text-align:${align(text.date.align)}"><strong>${esc(birthday.day)}</strong><span>${esc(birthday.month)}</span></p>` : "")
    + `<div class="bwish" style="${place({ x: text.wish.x, y: text.wish.y, w: text.wish.w })};text-align:${align(text.wish.align)}"><h2>Happy Birthday, ${esc(birthday.call)}</h2><p class="s${w}">${esc(birthday.wish)}</p></div>`
    + footer(text.footer) + "</div></div>";
}

