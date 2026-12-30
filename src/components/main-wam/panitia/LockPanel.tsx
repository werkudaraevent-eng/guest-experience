"use client";

import { useState } from "react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { Banner, Card, ConfirmDialog, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import { LOCK_CHOICE_LABELS, LOCK_CHOICES, LOCK_TITLES, lockAsk, lockText, type GameLock, type LockChoice } from "@/lib/main-wam/kunci";
import { mainWamApi } from "@/lib/routes";
import css from "./lock-panel.module.css";

/** Panitia, Kunci game: every game with its lock in one list. Each change is asked first, since it reaches every phone. */
export function LockPanel({ initial, testing, preview = false }: { initial: GameLock[]; testing: boolean; preview?: boolean }) {
  const [locks, setLocks] = useState(initial);
  const [asking, setAsking] = useState<{ lock: GameLock; choice: LockChoice } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function change() {
    if (!asking || busy) return;
    const { lock, choice } = asking;
    setAsking(null);
    if (preview) return;
    setBusy(true);
    try {
      const { data, message } = await mwRequest<{ locks: GameLock[] }>(mainWamApi.locksControl, { method: "PUT", json: { game: lock.game, choice } });
      setLocks(data.locks);
      toast.show({ text: message, tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  const ask = asking && lockAsk(asking.lock.game, asking.choice);
  return <>
    {testing && <Banner tone="info">Mode uji: penguji bisa membuka game yang ikut jadwal kapan saja. Pilih Kunci untuk melihat layar terkuncinya.</Banner>}
    <ul className={css.list}>
      {locks.map(lock => <li key={lock.game}>
        <Card as="section" aria-label={LOCK_TITLES[lock.game]} className={css.game}>
          <div className={css.head}>
            <h2>{LOCK_TITLES[lock.game]}</h2>
            <Pill tone={lock.open && !lock.trial ? "success" : "neutral"}>{lock.open && !lock.trial ? "Terbuka" : "Terkunci"}</Pill>
          </div>
          <p>{lockText(lock)}</p>
          <Segmented label={`Kunci ${LOCK_TITLES[lock.game]}`} value={lock.choice} onChange={choice => { if (!busy) setAsking({ lock, choice }); }}
            options={LOCK_CHOICES.map(value => ({ value, label: LOCK_CHOICE_LABELS[value], disabled: busy }))} />
        </Card>
      </li>)}
    </ul>
    <ConfirmDialog open={!!ask} title={ask?.title ?? ""} body={ask?.body} confirmLabel={ask?.confirmLabel ?? ""} onCancel={() => setAsking(null)} onConfirm={() => void change()} />
  </>;
}
