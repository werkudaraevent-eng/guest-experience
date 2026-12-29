"use client";

import { useId, useState } from "react";
import { Card, ConsoleButton } from "@/components/console";
import { Notice } from "@/components/ui";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { ToastLine, useToastLine } from "@/components/admin/wam-acara/kelompok/parts";
import { INSTAN_GAP_MAX, INSTAN_GAP_MINUTES } from "@/lib/main-wam/momen/filters";
import css from "./misi-admin.module.css";

export const INSTAN_GAP_API = "/api/admin/wam2026/misi/jeda-instan";

/** Admin WAM 2026 → Misi → Pengaturan: how long one person waits between two Instan (owner, 29 Dec 2026). The points are in Aturan poin, under it. */
export function InstanGapCard({ initial, onSaved }: { initial: number; onSaved?: (minutes: number) => void }) {
  const id = useId();
  const [text, setText] = useState(String(initial));
  const [wrong, setWrong] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToastLine();

  async function save() {
    const minutes = Number(text);
    const error = !/^\d+$/.test(text.trim()) ? "Isi angka bulat, 0 atau lebih." : minutes > INSTAN_GAP_MAX ? `Paling banyak ${INSTAN_GAP_MAX}.` : null;
    setWrong(error);
    setProblem(null);
    if (error) return;
    setBusy(true);
    try {
      const result = await adminRequest<{ minutes: number }>(INSTAN_GAP_API, { method: "POST", body: JSON.stringify({ minutes }) });
      if (result.data) { setText(String(result.data.minutes)); onSaved?.(result.data.minutes); }
      say(result.message || "Jeda Instan tersimpan.");
    } catch (failure) { setProblem(errorMessage(failure)); } finally { setBusy(false); }
  }

  return <Card title="Jeda Instan" id="jeda-instan">
    {problem && <Notice tone="error">{problem}</Notice>}
    <form className={css.form} noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className={css.formGrid}>
        <div className="field">
          <label htmlFor={id}>Jeda antar unggahan Instan (menit)</label>
          <input id={id} className="input" type="number" inputMode="numeric" min={0} max={INSTAN_GAP_MAX} step={1} value={text}
            aria-invalid={wrong ? true : undefined} aria-describedby={`${id}-hint${wrong ? ` ${id}-error` : ""}`} onChange={event => setText(event.target.value)} />
          <span id={`${id}-hint`} className={css.small}>Bawaan {INSTAN_GAP_MINUTES}, artinya tanpa jeda. Isi menit kalau perlu jeda per orang. Langsung berlaku setelah disimpan.</span>
          {wrong && <span id={`${id}-error`} className={css.fieldError}>{wrong}</span>}
        </div>
      </div>
      <div className={css.actions}><ConsoleButton type="submit" variant="primary" disabled={busy}>{busy ? "Menyimpan" : "Simpan jeda"}</ConsoleButton></div>
    </form>
    <ToastLine text={toast} />
  </Card>;
}
