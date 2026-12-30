"use client";

import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { LOCK_CHOICE_LABELS, LOCK_CHOICES, LOCK_TITLES, lockAsk, lockText, type GameLock, type LockInput } from "@/lib/main-wam/kunci";
import { isPracticeGame, practiceAsk } from "@/lib/main-wam/latihan";
import { mainWamAdminApi } from "@/lib/routes";
import css from "./game-admin.module.css";

/** Kunci game in Admin: the same locks as the panitia's screen, all of them in their own tab and each one on its game's tab. */
export function LockCard({ locks, testing = false, preview, onChange, onNotice }: {
  locks: GameLock[]; /** Mode uji: every game can be tried anyway, so no practice. */ testing?: boolean; preview: boolean; onChange: (locks: GameLock[]) => void; onNotice: (text: string, error: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, dialog] = useConfirm();

  async function send(input: LockInput, ask: ReturnType<typeof lockAsk>) {
    if (busy || !(await confirm(ask))) return;
    if (preview) return onNotice("Pratinjau: perubahan tidak disimpan.", false);
    setBusy(true);
    try {
      const response = await fetch(mainWamAdminApi.gameLocks, {
        method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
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
        const open = lock.open && !lock.trial, game = lock.game;
        return <li key={lock.game}>
          <div className={css.lockText}>
            <span className={css.bold}>{LOCK_TITLES[lock.game]} <span className={lock.practice ? css.pillWarn : open ? css.pillOk : css.pillNeutral}>{lock.practice ? "Latihan" : open ? "Terbuka" : "Terkunci"}</span></span>
            <p className={css.cardSub} suppressHydrationWarning>{lockText(lock)}</p>
          </div>
          <div className={css.tvActions} role="group" aria-label={`Kunci ${LOCK_TITLES[lock.game]}`}>
            {LOCK_CHOICES.map(choice => <button key={choice} type="button" className={choice === lock.choice ? css.primaryBtn : css.secondaryBtn} aria-pressed={choice === lock.choice}
              disabled={busy} onClick={() => { if (choice !== lock.choice) void send({ game, choice }, lockAsk(game, choice, !!lock.practice)); }}>{LOCK_CHOICE_LABELS[choice]}</button>)}
            {!testing && !lock.open && isPracticeGame(game) && <button type="button" className={css.secondaryBtn} disabled={busy}
              onClick={() => void send({ game, latihan: !lock.practice }, practiceAsk(LOCK_TITLES[game], !lock.practice))}>{lock.practice ? "Selesaikan latihan" : "Mulai latihan"}</button>}
          </div>
        </li>;
      })}
    </ul>
    {dialog}
  </section>;
}
