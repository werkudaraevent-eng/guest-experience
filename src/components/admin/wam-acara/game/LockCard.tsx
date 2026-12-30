"use client";

import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { LOCK_CHOICE_LABELS, LOCK_CHOICES, LOCK_TITLES, lockAsk, lockText, type GameLock, type LockChoice } from "@/lib/main-wam/kunci";
import { mainWamAdminApi } from "@/lib/routes";
import css from "./game-admin.module.css";

/** Kunci game in Admin: the same locks as the panitia's screen, all of them in their own tab and each one on its game's tab. */
export function LockCard({ locks, preview, onChange, onNotice }: {
  locks: GameLock[]; preview: boolean; onChange: (locks: GameLock[]) => void; onNotice: (text: string, error: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, dialog] = useConfirm();

  async function choose(lock: GameLock, choice: LockChoice) {
    if (choice === lock.choice || busy || !(await confirm(lockAsk(lock.game, choice)))) return;
    if (preview) return onNotice("Pratinjau: perubahan tidak disimpan.", false);
    setBusy(true);
    try {
      const response = await fetch(mainWamAdminApi.gameLocks, {
        method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game: lock.game, choice }),
      });
      const body = await response.json().catch(() => null) as { ok?: boolean; data?: { locks: GameLock[] }; message?: string } | null;
      if (response.ok && body?.ok && body.data) { onChange(body.data.locks); onNotice(body.message ?? "Kunci game disimpan.", false); }
      else onNotice(body?.message ?? "Kunci belum tersimpan. Coba lagi.", true);
    } catch {
      onNotice("Kunci belum tersimpan. Periksa koneksi lalu coba lagi.", true);
    } finally {
      setBusy(false);
    }
  }

  return <section className={css.card} aria-label="Kunci game">
    <div>
      <h2 className={`${css.cardTitle} ${css.tvTitle}`}><LockKeyhole size={18} aria-hidden /> Kunci game</h2>
      <p className={css.cardSub}>Selama terkunci, peserta hanya bisa membaca cara mainnya. Hasil yang sudah masuk tetap tersimpan.</p>
    </div>
    <ul className={css.locks}>
      {locks.map(lock => {
        const open = lock.open && !lock.trial;
        return <li key={lock.game}>
          <div className={css.lockText}>
            <span className={css.bold}>{LOCK_TITLES[lock.game]} <span className={open ? css.pillOk : css.pillNeutral}>{open ? "Terbuka" : "Terkunci"}</span></span>
            <p className={css.cardSub} suppressHydrationWarning>{lockText(lock)}</p>
          </div>
          <div className={css.tvActions} role="group" aria-label={`Kunci ${LOCK_TITLES[lock.game]}`}>
            {LOCK_CHOICES.map(choice => <button key={choice} type="button" className={choice === lock.choice ? css.primaryBtn : css.secondaryBtn} aria-pressed={choice === lock.choice}
              disabled={busy} onClick={() => void choose(lock, choice)}>{LOCK_CHOICE_LABELS[choice]}</button>)}
          </div>
        </li>;
      })}
    </ul>
    {dialog}
  </section>;
}
