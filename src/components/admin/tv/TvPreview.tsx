import { birthdayDate, youtubeThumb, type TvBirthdayCard, type TvItemKind, type TvWelcomeDesign } from "@/lib/pra-wam/tv";
import { TV_BIRTHDAY_CARD, TV_WELCOME_ART } from "@/lib/routes";
import { BIRTHDAY_SLOTS, BIRTHDAY_TEXT, birthdayLayout } from "@/lib/hosting/card";
import { signLayout, TV_SIGN, TV_WELCOME_NAME, welcomeLayout } from "@/lib/pra-wam/tv-sign";

/*
 * What a kind of playlist row looks like on a TV, at a glance: a small drawing of the slide
 * (16:9), not a live picture of it. The shapes follow the board (src/components/tv): the head with
 * the date and the clock, then the calendar, the list, the cards or the words in the middle. A
 * typed row shows its own words. Decorative: the row's name is always written beside it.
 */

const ink = { bg: "#0b1430", panel: "#16224a", line: "#263565", text: "#ffffff", muted: "#8fa0c8", accent: "#f2c96b" } as const;
const tones = ["#f0a43a", "#5aa9ff", "#53d28c", "#e879a6"] as const;
/** Words that fit the drawing: cut with an ellipsis, never shrunk. */
const short = (text: string, most: number) => { const clean = text.trim().replace(/\s+/g, " "); return clean.length > most ? `${clean.slice(0, most - 1).trimEnd()}…` : clean; };

/** Words in lines of about `per` letters, each word whole; at most `most` lines (the last then ends with an ellipsis: this is a drawing, the full words are on the row). */
function wrapWords(text: string, per: number, most = 4): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= per) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word);
  }
  return lines.length > most ? [...lines.slice(0, most - 1), `${lines[most - 1]}…`] : lines;
}

/** The head every calendar and list slide has: a kicker and a title on the left, the clock on the right. */
function Head({ wide = 44 }: { wide?: number }) {
  return <>
    <rect x="8" y="8" width="26" height="3" rx="1.5" fill={ink.accent} />
    <rect x="8" y="14" width={wide} height="5" rx="2.5" fill={ink.text} />
    <rect x="130" y="9" width="22" height="9" rx="2" fill={ink.text} opacity=".9" />
  </>;
}

function Shapes({ kind, title, body, design, call, date, photo, card }: { kind: TvItemKind; title: string; body: string; design: TvWelcomeDesign; call: string; date: string; photo: string; card: TvBirthdayCard }) {
  if (kind === "kalender_hari") return <>
    <Head />
    {[0, 1, 2].map(row => <g key={row}>
      <rect x="8" y={30 + row * 18} width="22" height="3" rx="1.5" fill={ink.muted} />
      <rect x="36" y={26 + row * 18} width="116" height="13" rx="3" fill={ink.panel} />
    </g>)}
    <rect x="58" y="27.5" width="26" height="10" rx="2.5" fill={tones[0]} />
    <rect x="98" y="27.5" width="20" height="10" rx="2.5" fill={tones[0]} />
    <rect x="46" y="45.5" width="44" height="10" rx="2.5" fill={tones[1]} />
    <rect x="104" y="63.5" width="22" height="10" rx="2.5" fill={tones[2]} />
    <rect x="94" y="24" width="1" height="54" fill={ink.accent} />
  </>;
  if (kind === "kalender_minggu") return <>
    <Head wide={56} />
    {[0, 1, 2, 3, 4].map(day => <g key={day}>
      <rect x={8 + day * 29.5} y="26" width="26" height="54" rx="3" fill={ink.panel} />
      <rect x={11 + day * 29.5} y="29" width="12" height="2.5" rx="1.25" fill={ink.muted} />
      {Array.from({ length: [2, 4, 3, 1, 3][day] }, (_, index) => <rect key={index} x={11 + day * 29.5} y={35 + index * 10} width="20" height="7" rx="2" fill={tones[(day + index) % tones.length]} />)}
    </g>)}
  </>;
  if (kind === "timeline") return <>
    <Head wide={50} />
    {[0, 1, 2, 3].map(row => <g key={row}>
      <rect x="8" y={26 + row * 14} width="144" height="11" rx="3" fill={ink.panel} />
      <circle cx="15" cy={31.5 + row * 14} r="2.5" fill={tones[row % tones.length]} />
      <rect x="22" y={30 + row * 14} width={[62, 48, 70, 54][row]} height="3" rx="1.5" fill={ink.text} />
      <rect x="124" y={30 + row * 14} width="22" height="3" rx="1.5" fill={ink.muted} />
    </g>)}
  </>;
  if (kind === "pengumuman") return <>
    <Head wide={38} />
    {[0, 1].map(card => <g key={card}>
      <rect x="8" y={26 + card * 28} width="144" height="24" rx="4" fill={ink.panel} />
      <rect x="14" y={31 + card * 28} width={[70, 54][card]} height="4" rx="2" fill={ink.text} />
      <rect x="14" y={38 + card * 28} width="124" height="2.5" rx="1.25" fill={ink.muted} />
      <rect x="14" y={43 + card * 28} width={[96, 110][card]} height="2.5" rx="1.25" fill={ink.muted} />
    </g>)}
  </>;
  // The Werkudara sign: its own picture, with the name where the TV writes it: broken into the same lines, in the same sizes (the drawing is 1.6 times the sign's width in hundredths).
  if ((kind === "sambutan" || kind === "tamu") && design === "werkudara") {
    const note = kind === "tamu" ? body : "";
    const layout = signLayout({ name: title || "Nama tamu", note, facts: false });
    const nameSize = TV_SIGN.name[layout.name.key].size * 1.6, noteSize = TV_SIGN.note[layout.note].size * 1.6;
    const noteLines = note ? wrapWords(note, TV_SIGN.note[layout.note].cap) : [];
    const nameHeight = layout.name.lines.length * nameSize * 1.15;
    const under = noteLines.length ? 2.6 + noteLines.length * noteSize * 1.3 : kind === "sambutan" ? 2.6 + 2.4 : 0;
    // The middle of the sign is 44 % to 77 % of its height; the words are centred in it.
    const top = 90 * 0.605 - (nameHeight + under) / 2;
    return <>
      <image href={TV_WELCOME_ART} width="160" height="90" preserveAspectRatio="xMidYMid slice" />
      {layout.name.lines.map((line, index) => <text key={index} x="80" y={top + (index + 0.8) * nameSize * 1.15} textAnchor="middle" fontSize={nameSize} fontWeight="600" fill={ink.text}>{line}</text>)}
      {noteLines.map((line, index) => <text key={`n${index}`} x="80" y={top + nameHeight + 2.6 + (index + 0.8) * noteSize * 1.3} textAnchor="middle" fontSize={noteSize} fill="#cfe6fb">{line}</text>)}
      {kind === "sambutan" && <><rect x="56" y={top + nameHeight + 2.6} width="20" height="2.4" rx="1.2" fill="#8fd0f5" /><rect x="82" y={top + nameHeight + 2.6} width="24" height="2.4" rx="1.2" fill="#8fd0f5" /></>}
    </>;
  }
  if (kind === "sambutan" || kind === "tamu") return <>
    {kind === "sambutan" && design === "foto" && <>
      {/* A visit's cover photo, darkened, behind the words. */}
      <rect width="160" height="90" fill="#27405e" />
      <path d="M0 90 L46 46 L74 70 L104 38 L160 90 Z" fill="#1c3049" />
      <circle cx="128" cy="22" r="9" fill="#3a5a80" />
      <rect width="160" height="90" fill="#050a18" opacity=".45" />
    </>}
    <text x="80" y="32" textAnchor="middle" fontSize="6.5" fontWeight="700" letterSpacing=".6" fill={ink.accent}>SELAMAT DATANG</text>
    {(() => {
      // The name in the same lines as the board writes it, in its sizes (the drawing is 0.9 of a unit to the unit).
      const name = welcomeLayout(title || "Nama tamu");
      const size = TV_WELCOME_NAME[name.key].size * 0.9;
      return name.lines.map((line, index) => <text key={index} x="80" y={50 - (name.lines.length - 1) * size * 0.575 + index * size * 1.15} textAnchor="middle" fontSize={size} fontWeight="700" fill={ink.text}>{line}</text>);
    })()}
    {kind === "sambutan"
      ? <><rect x="46" y="60" width="28" height="3.5" rx="1.75" fill={ink.text} opacity=".85" /><rect x="82" y="60" width="34" height="3.5" rx="1.75" fill={ink.text} opacity=".85" /></>
      : body ? <text x="80" y="63" textAnchor="middle" fontSize="6" fill={ink.muted}>{short(body, 40)}</text>
      : <rect x="50" y="59" width="60" height="3" rx="1.5" fill={ink.muted} />}
  </>;
  // A countdown: what it counts to, and the time left in four boxes (days, hours, minutes, seconds; sample numbers).
  if (kind === "hitung_mundur") return <>
    <rect x="58" y="12" width="44" height="3" rx="1.5" fill={ink.accent} />
    {wrapWords(title || "Nama rapat", 24, 2).map((line, index) => <text key={index} x="80" y={27 + index * 9} textAnchor="middle" fontSize="7.5" fontWeight="700" fill={ink.text}>{line}</text>)}
    {["02", "14", "35", "09"].map((digits, box) => <g key={box}>
      <rect x={14 + box * 34} y="46" width="30" height="26" rx="4" fill={ink.panel} stroke={ink.line} />
      <text x={29 + box * 34} y="62" textAnchor="middle" fontSize="12" fontWeight="700" fill={ink.text}>{digits}</text>
      <rect x={21 + box * 34} y="66" width="16" height="2" rx="1" fill={ink.muted} />
    </g>)}
  </>;
  if (kind === "teks") return <>
    <text x="80" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill={ink.text}>{short(title || "Judul teks", 22)}</text>
    {body ? <text x="80" y="55" textAnchor="middle" fontSize="6.5" fill={ink.muted}>{short(body, 40)}</text>
      : <><rect x="40" y="50" width="80" height="3" rx="1.5" fill={ink.muted} /><rect x="52" y="57" width="56" height="3" rx="1.5" fill={ink.muted} /></>}
  </>;
  // A birthday greeting on the team's own card (the one every row had before 9 Dec 2026): upright in the middle, with the name, the date and the photo where the TV puts them.
  if (kind === "ultah" && card === "klasik") {
    const on = birthdayDate(date);
    // The card is 1131 × 1600: 63.6 wide at the drawing's full height, starting 48.2 from the left.
    return <>
      <rect width="160" height="90" fill="#f0f0f0" />
      <image href={TV_BIRTHDAY_CARD} x="48.2" y="0" width="63.6" height="90" />
      <text x="61.6" y="20.2" fontSize={title.length > 14 ? 3.6 : 4.8} fontWeight="800" fill="#0d0d0f">{short(title || "Nama lengkap", 20)}</text>
      {on.day && <text x="95.6" y="16" textAnchor="middle" fontSize="5" fontWeight="800" fill="#0d0d0f">{on.day}</text>}
      {on.day && <text x="95.6" y="19.6" textAnchor="middle" fontSize="2.4" fontWeight="700" fill="#0d0d0f">{on.month}</text>}
      {photo && <image href={photo} x="62" y="23" width="36" height="42" preserveAspectRatio="xMidYMax meet" />}
      <text x="80" y="75" textAnchor="middle" fontSize="2.3" fontStyle="italic" fontWeight="700" fill="#0d0d0f">{short(`Happy Birthday ${call || title || "…"}`, 34)}</text>
      <text x="80" y="78" textAnchor="middle" fontSize="1.9" fontStyle="italic" fill="#3b3b40">{short(body, 60)}</text>
    </>;
  }
  // A birthday greeting on the signage card (16:9) in the layout this person gets, with the name, the day, the photo in the silhouette's place and the wish where the TV puts them.
  if (kind === "ultah") {
    const on = birthdayDate(date);
    const name = title || "Nama lengkap";
    const layout = birthdayLayout(name);
    const k = 160 / 1920, text = BIRTHDAY_TEXT[layout], slot = BIRTHDAY_SLOTS[layout];
    const art = `/tv/kartu/ultah-${layout}`;
    const anchor = (align: string) => align === "right" ? "end" : align === "center" ? "middle" : "start";
    const edge = (box: { x: number; w: number; align: string }) => (box.align === "right" ? box.x + box.w : box.align === "center" ? box.x + box.w / 2 : box.x) * k;
    return <>
      <rect width="160" height="90" fill="#e6e6e1" />
      <image href={`${art}-bawah.svg`} width="160" height="90" />
      <image href={photo || "/tv/kartu/siluet.png"} x={slot.x * k} y={slot.y * k} width={slot.w * k} height={slot.h * k} preserveAspectRatio="xMidYMin slice" />
      <image href={`${art}-atas.svg`} width="160" height="90" />
      <text x={edge(text.name)} y={text.name.y * k + 8} textAnchor={anchor(text.name.align)} fontSize={name.length > 14 ? 5.2 : 7} fontWeight="700" fill="#111111">{short(name, 20)}</text>
      {on.day && <text x={edge(text.date)} y={text.date.y * k + 9} textAnchor={anchor(text.date.align)} fontSize="8" fontWeight="700" fill="#1b3fa0">{on.day} {on.month}</text>}
      <text x={edge(text.wish)} y={text.wish.y * k + 5} textAnchor={anchor(text.wish.align)} fontSize="2.8" fontStyle="italic" fontWeight="700" fill="#111111">{short(`Happy Birthday, ${call || title || "…"}`, 34)}</text>
      <text x={edge(text.wish)} y={text.wish.y * k + 9} textAnchor={anchor(text.wish.align)} fontSize="2.2" fontStyle="italic" fill="#464646">{short(body, 60)}</text>
    </>;
  }
  // A video: its own still from YouTube (`body` is the video's id), with the play mark over it.
  // WLM's race: the podium of three on the left with its crown, and the list on the right, in WLM's ink and gold.
  if (kind === "peringkat") return <>
    <rect width="160" height="90" fill="#0E1525" />
    <circle cx="44" cy="40" r="7" fill="#1A2234" stroke="#F4C542" strokeWidth="1.4" />
    <path d="M40 29l2 2.4 2-2.4 2 2.4 2-2.4 .8 4h-9.6z" fill="#F4C542" />
    <circle cx="22" cy="48" r="5.5" fill="#1A2234" stroke="#CDD5E0" strokeWidth="1.2" />
    <circle cx="66" cy="52" r="5" fill="#1A2234" stroke="#E39A62" strokeWidth="1.2" />
    <rect x="35" y="58" width="18" height="24" rx="2" fill="#1A2234" /><rect x="35" y="58" width="18" height="1.4" fill="#F4C542" />
    <rect x="13" y="62" width="18" height="20" rx="2" fill="#1A2234" /><rect x="13" y="62" width="18" height="1.4" fill="#CDD5E0" />
    <rect x="57" y="66" width="18" height="16" rx="2" fill="#1A2234" /><rect x="57" y="66" width="18" height="1.4" fill="#E39A62" />
    <rect x="12" y="9" width="12" height="5" rx="1.5" fill="#C5F23A" /><rect x="12" y="17" width="34" height="6" rx="2" fill="#F4F6FA" />
    <rect x="88" y="8" width="64" height="12" rx="3" fill="#2a2412" stroke="#F4C542" strokeOpacity=".5" strokeWidth=".6" />
    <rect x="88" y="24" width="64" height="60" rx="3" fill="#1A2234" />
    {[0, 1, 2, 3, 4].map(row => <g key={row}>
      <circle cx="96" cy={32 + row * 11} r="3.4" fill={["#F4C542", "#CDD5E0", "#E39A62", "#2b3550", "#2b3550"][row]} />
      <rect x="103" y={29.5 + row * 11} width="26" height="2.6" rx="1.3" fill="#F4F6FA" opacity=".85" />
      <rect x="103" y={33.5 + row * 11} width="14" height="1.8" rx=".9" fill="#8691A5" />
      <rect x="138" y={30 + row * 11} width="10" height="3" rx="1.5" fill="#F4F6FA" opacity=".9" />
    </g>)}
  </>;
  if (kind === "video") return <>
    {body && <image href={youtubeThumb(body)} width="160" height="90" preserveAspectRatio="xMidYMid slice" />}
    <rect width="160" height="90" fill="#050a18" opacity=".3" />
    <circle cx="80" cy="45" r="13" fill="#050a18" opacity=".7" />
    <path d="M76 38 L88 45 L76 52 Z" fill={ink.text} />
  </>;
  // A picture without its file at hand (the upload's pane): a frame with a landscape.
  return <>
    <rect x="34" y="18" width="92" height="54" rx="5" fill={ink.panel} stroke={ink.line} />
    <circle cx="56" cy="35" r="6" fill={ink.accent} />
    <path d="M38 68 L66 44 L84 58 L98 48 L122 68 Z" fill={tones[1]} />
  </>;
}

/** The drawing for a kind; `title` and `body` are a typed row's own words, shown in it. */
export function TvPreview({ kind, title = "", body = "", design = "werkudara", call = "", date = "", photo = "", card = "klasik", className }: { kind: TvItemKind; title?: string; body?: string; design?: TvWelcomeDesign; call?: string; date?: string; photo?: string; card?: TvBirthdayCard; className?: string }) {
  return <svg className={className} viewBox="0 0 160 90" role="img" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
    <rect width="160" height="90" fill={ink.bg} />
    <Shapes kind={kind} title={title} body={body} design={design} call={call} date={date} photo={photo} card={card} />
  </svg>;
}
