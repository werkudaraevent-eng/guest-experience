"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { Button, GroupBadge } from "@/components/main-wam/ui";
import { FAVORIT_NAME, favoritNames, percentText, type Favorit } from "@/lib/main-wam/karaoke";
import css from "../game.module.css";

/** The favourite of the second round on a participant's phone: one pick, never their own kelompok, to be changed while the vote is open; later who it became. */
export function FavoritCard({ favorit, ownGroupId, sending, onSend }: { favorit: Favorit; ownGroupId: string | null; sending: boolean; onSend: (groupId: string) => void }) {
  const mine = favorit.mine ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const choice = picked ?? mine;
  const nameOf = (id: string | null) => favorit.teams.find(team => team.id === id)?.name;

  if (favorit.phase !== "buka") {
    const { winners } = favorit;
    return (
      <section className={css.card} aria-label={FAVORIT_NAME} aria-live="polite">
        <div className={css.row}>
          <h2 className={css.heading}>{winners.length ? `${FAVORIT_NAME}: ${favoritNames(winners)}` : "Vote Favorit sudah ditutup"}</h2>
          <Heart size={20} aria-hidden />
        </div>
        <p className={css.body}>{winners.length ? `Dipilih ${percentText(winners[0].percent)} suara${winners.length > 1 ? " masing-masing" : ""}.` : "Pemenangnya diumumkan di layar panggung."}{mine && ` Pilihanmu ${nameOf(mine)}.`}</p>
      </section>
    );
  }
  return (
    <section className={css.card}>
      <div className={css.row}>
        <h2 className={css.heading}>Pilih {FAVORIT_NAME}</h2>
        <Heart size={20} aria-hidden />
      </div>
      <p className={css.body}>{mine ? `Pilihanmu ${nameOf(mine)}, sudah terkirim. Bisa diganti selama vote dibuka.` : "Pilih satu penampilan putaran kedua yang paling menghibur dan paling kamu ingat. Kelompokmu sendiri tidak ikut."}</p>
      <div role="radiogroup" aria-label={FAVORIT_NAME} className={css.turnList}>
        {favorit.teams.filter(team => team.id !== ownGroupId).map(team => (
          <label key={team.id} className={`${css.turnRow} ${css.pickRow}`}>
            <GroupBadge number={team.number} size="s" />
            <span className={`${css.turnName} ${css.turnGrow}`}>{team.name}</span>
            <input type="radio" name="mw-karaoke-favorit" className={css.pickInput} checked={choice === team.id} disabled={sending} onChange={() => setPicked(team.id)} />
          </label>
        ))}
      </div>
      <Button block disabled={!choice || choice === mine || sending} onClick={() => choice && onSend(choice)}>{mine ? "Ganti pilihan" : "Kirim pilihan"}</Button>
    </section>
  );
}
