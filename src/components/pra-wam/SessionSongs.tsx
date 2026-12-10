import { ChevronDown, Music } from "lucide-react";
import { stanzasOf, type SessionSong } from "@/lib/pra-wam/session-songs";
import { wishFonts } from "@/components/wishing/font";
import { Sparkle } from "@/components/wishing/Ornament";
import css from "./session-songs.module.css";

/**
 * Lirik lagu (10 Dec 2026): the session's songs, to sing along from the phone. Each song opens in place (one tap on its title);
 * the first is open when there is only one. Stanzas are kept apart, every line whole (no cut text).
 */
export function SessionSongs({ songs, heading = "Lirik lagu" }: { songs: readonly SessionSong[]; heading?: string }) {
  if (!songs.length) return null;
  return <section className={`${wishFonts} ${css.songs}`} aria-labelledby="lirik-lagu">
    <h2 id="lirik-lagu" className={css.heading}><Music size={16} aria-hidden /> {heading} <Sparkle className={css.spark} /></h2>
    <ol className={css.list}>
      {songs.map((song, index) => <li key={song.id}>
        <details className={css.song} open={songs.length === 1 || undefined}>
          <summary className={css.summary}>
            <span className={css.number} aria-hidden>{index + 1}</span>
            <span className={css.titles}><strong>{song.title}</strong>{song.by && <small>{song.by}</small>}</span>
            <ChevronDown className={css.chevron} size={20} aria-hidden />
          </summary>
          <div className={css.lyrics}>
            {stanzasOf(song.lyrics).map((stanza, at) => <p key={at}>{stanza.map((line, n) => <span key={n}>{line}{n < stanza.length - 1 && <br />}</span>)}</p>)}
          </div>
        </details>
      </li>)}
    </ol>
  </section>;
}
