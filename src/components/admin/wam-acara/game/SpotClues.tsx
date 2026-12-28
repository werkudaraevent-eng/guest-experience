"use client";

import { useState, type ChangeEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import type { GameAction, GameAdminData } from "@/lib/main-wam/admin/game-data";
import { CLUE_COUNT, CLUE_TEXT_MAX, cluesReady, type ClueView } from "@/lib/main-wam/gts-clue";
import { mainWamAdminApi } from "@/lib/routes";
import css from "./game-admin.module.css";

export const fiveClues = (clues: readonly ClueView[] = []): ClueView[] => Array.from({ length: CLUE_COUNT }, (_, index) => clues[index] ?? { text: "", imageUrl: null });
export const cluesText = (clues: readonly ClueView[]) => (cluesReady(clues) ? "5 clue lengkap" : `${clues.filter(clue => clue.text.trim()).length} dari ${CLUE_COUNT} clue, belum dimainkan`);

const HINTS = ["Kebiasaan yang jarang orang tahu", "", "", "", "Yang hampir pasti langsung dikenali"];

/** The five clues of a colleague: the texts are saved with the spot, a photo at once. */
export function SpotClues({ id, clues, ready, preview, busy, onChange, onSaved, onNotice, send }: {
  id?: string; clues: ClueView[]; /** Migration 202612280050 ran. */ ready: boolean; preview: boolean; busy: boolean;
  onChange: (index: number, patch: Partial<ClueView>) => void;
  onSaved: (data: GameAdminData) => void;
  onNotice: (notice: { text: string; error: boolean }) => void;
  send: (action: GameAction, done: string) => Promise<boolean>;
}) {
  const [sending, setSending] = useState(false);
  const off = busy || sending || !ready;

  async function upload(event: ChangeEvent<HTMLInputElement>, index: number) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (preview) { onChange(index, { imageUrl: URL.createObjectURL(file) }); return; }
    if (!id) return;
    setSending(true);
    try {
      const form = new FormData();
      form.set("id", id);
      form.set("clue", String(index + 1));
      form.set("file", file);
      const response = await fetch(mainWamAdminApi.gameClue, { method: "POST", credentials: "same-origin", body: form });
      const body = await response.json().catch(() => null) as { ok?: boolean; data?: GameAdminData; message?: string } | null;
      if (!response.ok || !body?.ok || !body.data) { onNotice({ text: body?.message ?? "Foto belum tersimpan. Coba lagi.", error: true }); return; }
      onSaved(body.data);
      onChange(index, { imageUrl: body.data.spots.find(spot => spot.id === id)?.clues[index]?.imageUrl ?? null });
      onNotice({ text: `Foto clue ${index + 1} disimpan.`, error: false });
    } catch {
      onNotice({ text: "Foto belum tersimpan. Periksa koneksi lalu coba lagi.", error: true });
    } finally {
      setSending(false);
    }
  }

  async function remove(index: number) {
    if (!id || await send({ action: "clue_photo_remove", id, clue: index + 1 }, `Foto clue ${index + 1} dilepas.`)) onChange(index, { imageUrl: null });
  }

  return (
    <fieldset className={css.clues}>
      <legend>Lima clue, dari yang paling sulit</legend>
      {!ready && <p className={css.subText}>Clue menunggu pembaruan database.</p>}
      {clues.map((clue, index) => (
        <div key={index} className={css.clueRow}>
          <label className={css.field}>
            Clue {index + 1}
            <input className={css.input} value={clue.text} maxLength={CLUE_TEXT_MAX} disabled={!ready} onChange={event => onChange(index, { text: event.target.value })} placeholder={HINTS[index]} />
          </label>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed storage address or a local preview */}
          {clue.imageUrl && <img src={clue.imageUrl} alt={`Foto clue ${index + 1}`} className={css.thumb} />}
          {ready && (id || preview) && (
            <label className={css.secondaryBtn} aria-disabled={off}>
              <ImagePlus size={16} aria-hidden /> Foto clue {index + 1}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={off} onChange={event => void upload(event, index)} />
            </label>
          )}
          {clue.imageUrl && <button type="button" className={css.dangerBtn} disabled={off} aria-label={`Lepas foto clue ${index + 1}`} onClick={() => void remove(index)}><Trash2 size={14} aria-hidden /></button>}
        </div>
      ))}
      <p className={css.subText}>Nilai mulai 100 poin dan turun 20 tiap clue baru. Nama lengkap nilainya penuh, panggilan 70%. Foto clue boleh kosong; jangan pakai foto yang memperlihatkan wajah atau nama. {id ? "" : "Simpan dulu untuk menambahkan foto."}</p>
    </fieldset>
  );
}
