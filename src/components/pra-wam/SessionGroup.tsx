import Link from "next/link";
import { Camera, ClipboardList, Shirt, Users } from "lucide-react";
import type { MyGroup } from "@/lib/pra-wam/session-groups";
import { upAlbumPath } from "@/lib/routes";
import { wishFonts } from "@/components/wishing/font";
import { GoldMark, Sparkle } from "@/components/wishing/Ornament";
import { Avatar } from "./Avatar";
import css from "./session-group.module.css";

/**
 * A jobdesk as panitia typed it: a line that ends with ":" heads a role, a line that starts with "•" or "-" is one duty
 * (a list under its role), any other line is plain text.
 */
function Jobdesk({ text }: { text: string }) {
  const blocks: { head?: string; text?: string; duties: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const duty = /^[•\-–]\s*(.+)$/.exec(line);
    if (duty) { (blocks.at(-1) ?? blocks[blocks.push({ duties: [] }) - 1]).duties.push(duty[1]); continue; }
    if (line.endsWith(":")) blocks.push({ head: line.slice(0, -1), duties: [] });
    else blocks.push({ text: line, duties: [] });
  }
  return <div className={css.jobdesk}>{blocks.map((block, at) => <div key={at} className={block.head ? css.role : undefined}>
    {block.head && <h4 className={css.roleName}>{block.head}</h4>}
    {block.text && <p className={css.text}>{block.text}</p>}
    {block.duties.length > 0 && <ul className={css.duties}>{block.duties.map((item, n) => <li key={n}>{item}</li>)}</ul>}
  </div>)}</div>;
}

/**
 * Kelompokmu (10 Dec 2026): the participant's group in this session, straight away (no wheel): the group's name, jobdesk,
 * dresscode, the people in it, and the Wishing Corner button. Before Umumkan it says the group comes soon (with the dresscode).
 * Dressed as the Christmas Tree Lighting key visual (deep wine, gold, spaced capitals, a script line), like Wishing Corner.
 */
export function SessionGroup({ view }: { view: MyGroup }) {
  const { group } = view;
  const dresscode = group?.dresscode || view.dresscode;
  return <section className={`${wishFonts} ${css.card}`} aria-labelledby="kelompokmu">
    <Sparkle className={`${css.spark} ${css.sparkA}`} />
    <Sparkle className={`${css.spark} ${css.sparkB}`} />
    <div className={css.head}>
      <div className={css.headText}>
        <p className={css.kicker}>Kelompokmu</p>
        <h2 id="kelompokmu" className={css.name}>{group ? group.name : view.announced ? "Kamu belum masuk kelompok" : "Kelompok segera diumumkan"}</h2>
        <p className={css.script}>One Christmas, One Light</p>
      </div>
      <GoldMark className={css.mark} />
    </div>
    {!group && <p className={css.note}>{view.announced ? "Tanyakan ke panitia di lokasi, nanti kamu dimasukkan ke salah satu kelompok." : "Buka lagi halaman ini saat acara. Kelompok, jobdesk, dan teman satu kelompokmu muncul di sini."}</p>}

    {group?.jobdesk && <div className={css.block}>
      <h3 className={css.label}><ClipboardList size={16} aria-hidden /> Jobdesk</h3>
      <Jobdesk text={group.jobdesk} />
    </div>}
    {dresscode && <div className={css.block}>
      <h3 className={css.label}><Shirt size={16} aria-hidden /> Dresscode</h3>
      <p className={css.text}>{dresscode}</p>
    </div>}
    {group && group.members.length > 0 && <div className={css.block}>
      <h3 className={css.label}><Users size={16} aria-hidden /> Satu kelompok <span className={css.count}>{group.members.length} orang</span></h3>
      <ul className={css.members}>{group.members.map((person, at) => <li key={at} className={person.me ? css.me : undefined}>
        <span className={css.face}><Avatar name={person.name} photo={person.photo} size="sm" decorative /></span>
        <span className={css.person}>{person.name}</span>
        {person.me && <span className={css.you}>kamu</span>}
      </li>)}</ul>
    </div>}
    {view.album && <Link className={css.wish} href={upAlbumPath(view.album)}><Camera size={18} aria-hidden /> Kirim harapan &amp; foto</Link>}
  </section>;
}
