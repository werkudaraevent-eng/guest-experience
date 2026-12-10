import Link from "next/link";
import { Camera, ClipboardList, Shirt, Users } from "lucide-react";
import type { MyGroup } from "@/lib/pra-wam/session-groups";
import { upAlbumPath } from "@/lib/routes";
import { Avatar } from "./Avatar";
import css from "./session-group.module.css";

const lines = (text: string) => text.split("\n").map((line, at) => <span key={at}>{line}{at < text.split("\n").length - 1 && <br />}</span>);

/**
 * Kelompokmu (10 Dec 2026): the participant's group in this session, straight away (no wheel): the group's name, jobdesk,
 * dresscode, the people in it, and the Wishing Corner button. Before Umumkan it says the group comes soon (with the dresscode).
 */
export function SessionGroup({ view }: { view: MyGroup }) {
  const { group } = view;
  const dresscode = group?.dresscode || view.dresscode;
  return <section className={css.card} aria-labelledby="kelompokmu">
    <p className={css.kicker}><Users size={16} aria-hidden /> Kelompokmu</p>
    {group ? <h2 id="kelompokmu" className={css.name}>{group.name}</h2>
      : <h2 id="kelompokmu" className={css.name}>{view.announced ? "Kamu belum masuk kelompok" : "Kelompok segera diumumkan"}</h2>}
    {!group && <p className={css.note}>{view.announced ? "Tanyakan ke panitia di lokasi, nanti kamu dimasukkan ke salah satu kelompok." : "Buka lagi halaman ini saat acara. Kelompok, jobdesk, dan teman satu kelompokmu muncul di sini."}</p>}

    {group?.jobdesk && <div className={css.block}>
      <h3 className={css.label}><ClipboardList size={16} aria-hidden /> Jobdesk</h3>
      <p className={css.text}>{lines(group.jobdesk)}</p>
    </div>}
    {dresscode && <div className={css.block}>
      <h3 className={css.label}><Shirt size={16} aria-hidden /> Dresscode</h3>
      <p className={css.text}>{lines(dresscode)}</p>
    </div>}
    {group && group.members.length > 0 && <div className={css.block}>
      <h3 className={css.label}><Users size={16} aria-hidden /> Satu kelompok <span className={css.count}>{group.members.length} orang</span></h3>
      <ul className={css.members}>{group.members.map((person, at) => <li key={at} className={person.me ? css.me : undefined}>
        <Avatar name={person.name} photo={person.photo} size="sm" decorative /><span>{person.name}{person.me && <small> (kamu)</small>}</span>
      </li>)}</ul>
    </div>}
    {view.album && <Link className={`button button--primary ${css.wish}`} href={upAlbumPath(view.album)}><Camera size={18} aria-hidden /> Kirim harapan &amp; foto</Link>}
  </section>;
}
