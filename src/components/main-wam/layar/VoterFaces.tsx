import type { CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import type { LayarVoter } from "@/lib/main-wam/layar";
import css from "./faces.module.css";

/**
 * One circle per person who may score: empty until their score is in, then the photo they use in the app
 * (or their initials) in the next free place. Nobody is named, and an empty circle says nothing about who is
 * still missing (owner, 28 Dec 2026). The stage screen and Lihat live share it; `className` sets the size and colours.
 */
export function VoterFaces({ voters, total, label, className, style }: { voters: LayarVoter[]; total: number; /** In the phone's own language; the stage screen is Indonesian. */ label?: string; className: string; style?: CSSProperties }) {
  const waiting = Math.max(0, total - voters.length);
  return (
    <div className={cx(css.faces, className)} style={style} role="img" aria-label={label ?? `${voters.length} dari ${voters.length + waiting} sudah menilai`}>
      {voters.map(voter => (
        <span key={voter.id} className={cx(css.face, css.in)}>
          {voter.initials}
          {/* Over the initials: a photo that fails to load (empty alt) shows nothing, so the initials stay. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- a redirect to a signed storage address */}
          {voter.photo && <img src={voter.photo} alt="" decoding="async" />}
        </span>
      ))}
      {Array.from({ length: waiting }, (_, i) => <span key={`kosong-${i}`} className={css.face} />)}
    </div>
  );
}
