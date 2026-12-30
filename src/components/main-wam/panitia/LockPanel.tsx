"use client";

import { useState } from "react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { Banner, Button, Card, ConfirmDialog, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import { LOCK_CHOICE_LABELS, LOCK_CHOICES, LOCK_TITLES, lockAsk, lockText, type GameLock, type LockChoice, type LockInput } from "@/lib/main-wam/kunci";
import { isPracticeGame, practiceAsk } from "@/lib/main-wam/latihan";
import { mainWamApi } from "@/lib/routes";
import css from "./lock-panel.module.css";

/** Panitia, Kunci game: every game with its lock in one list, and its practice while participants are locked out. Each change is asked first, since it reaches the phones. */
export function LockPanel({ initial, testing, preview = false }: { initial: GameLock[]; testing: boolean; preview?: boolean }) {
  const [locks, setLocks] = useState(initial);
  const [asking, setAsking] = useState<{ ask: { title: string; body: string; confirmLabel: string }; input: LockInput } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function change() {
    if (!asking || busy) return;
    const { input } = asking;
    setAsking(null);
    if (preview) return;
    setBusy(true);
    try {
      const { data, message } = await mwRequest<{ locks: GameLock[] }>(mainWamApi.locksControl, { method: "PUT", json: input });
      setLocks(data.locks);
      toast.show({ text: message, tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  const askLock = (lock: GameLock, choice: LockChoice) => { if (!busy) setAsking({ ask: lockAsk(lock.game, choice, !!lock.practice), input: { game: lock.game, choice } }); };
  const askPractice = (lock: GameLock) => { if (isPracticeGame(lock.game)) setAsking({ ask: practiceAsk(LOCK_TITLES[lock.game], !lock.practice), input: { game: lock.game, latihan: !lock.practice } }); };
  const ask = asking?.ask;
  return <>
    {testing && <Banner tone="info">Mode uji: penguji bisa membuka game yang ikut jadwal kapan saja. Pilih Kunci untuk melihat layar terkuncinya.</Banner>}
    <ul className={css.list}>
      {locks.map(lock => <li key={lock.game}>
        <Card as="section" aria-label={LOCK_TITLES[lock.game]} className={css.game}>
          <div className={css.head}>
            <h2>{LOCK_TITLES[lock.game]}</h2>
            <Pill tone={lock.practice ? "active" : lock.open && !lock.trial ? "success" : "neutral"}>{lock.practice ? "Latihan" : lock.open && !lock.trial ? "Terbuka" : "Terkunci"}</Pill>
          </div>
          <p>{lockText(lock)}</p>
          <Segmented label={`Kunci ${LOCK_TITLES[lock.game]}`} value={lock.choice} onChange={choice => askLock(lock, choice)}
            options={LOCK_CHOICES.map(value => ({ value, label: LOCK_CHOICE_LABELS[value], disabled: busy }))} />
          {/* In mode uji every game can be tried anyway; an open game holds what participants do. */}
          {!testing && !lock.open && isPracticeGame(lock.game) && <Button variant="secondary" block disabled={busy} onClick={() => askPractice(lock)}>{lock.practice ? "Selesaikan latihan" : "Mulai latihan"}</Button>}
        </Card>
      </li>)}
    </ul>
    <ConfirmDialog open={!!ask} title={ask?.title ?? ""} body={ask?.body} confirmLabel={ask?.confirmLabel ?? ""} onCancel={() => setAsking(null)} onConfirm={() => void change()} />
  </>;
}
