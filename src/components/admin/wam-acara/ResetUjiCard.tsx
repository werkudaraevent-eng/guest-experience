"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ConsoleButton } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { OUTSIDERS_TEXT, UJI_CLEARED, UJI_KEPT, ujiCountText, ujiHasResults, type UjiResetState } from "@/lib/main-wam/reset-uji";
import type { MainWamMode } from "@/lib/main-wam/types";
import { mainWamAdminApi } from "@/lib/routes";
import css from "./main-wam-settings.module.css";

const when = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Admin WAM 2026 → Pengaturan: clear every test result at once, in mode uji only. The first press counts again and asks; the second clears. */
export function ResetUjiCard({ id, mode, initial }: { id: string; mode: MainWamMode; initial: UjiResetState | null }) {
  const [state, setState] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const testing = mode === "uji";

  async function run(action: () => Promise<void>) {
    setBusy(true); setMessage(null);
    try { await action(); }
    catch (problem) { setConfirming(false); setMessage({ tone: "error", text: errorMessage(problem) }); }
    finally { setBusy(false); }
  }
  const ask = () => run(async () => { setState((await adminRequest<UjiResetState>(mainWamAdminApi.testReset)).data!); setConfirming(true); });
  const clear = () => run(async () => {
    const result = await adminRequest<UjiResetState>(mainWamAdminApi.testReset, { method: "POST" });
    setState(result.data!); setConfirming(false); setMessage({ tone: "success", text: result.message });
  });

  const held = !!state?.outsiders;
  const empty = !!state && !ujiHasResults(state.counts);
  return <Card title="Reset hasil uji" id={id}>
    <p className={css.note}>Menghapus semua hasil percobaan sekaligus, supaya uji berikutnya mulai dari kosong. Salinannya disimpan dulu di database.</p>
    {!state ? <Notice tone="warning">Hasil uji belum bisa dihitung. Muat ulang halaman.</Notice>
      : !state.migrated ? <Notice tone="warning">Reset hasil uji menunggu pembaruan sistem. Hubungi tim CoE.</Notice>
        : <>
          <h3 className={css.listTitle}>Yang dibersihkan</h3>
          <ul className={css.rows} aria-label="Yang dibersihkan">
            {UJI_CLEARED.map(({ label, parts }) => <li key={label} className={css.row}><span className={css.rowText}><span>{label}</span><span>{ujiCountText(parts, state.counts)}</span></span></li>)}
          </ul>
          <h3 className={css.listTitle}>Yang tidak disentuh</h3>
          <ul className={css.kept} aria-label="Yang tidak disentuh">{UJI_KEPT.map(text => <li key={text}>{text}</li>)}</ul>
          {state.last && <p className={css.note}>Reset terakhir: {when(state.last)} WIB.</p>}
          {!testing && <Notice tone="info">Hanya bisa dipakai saat Mode acara WAM 2026 (uji).</Notice>}
          {testing && held && <Notice tone="warning">{OUTSIDERS_TEXT(state.outsiders)}</Notice>}
          {confirming && !held && <Notice tone="warning" role="alert">{empty ? "Tidak ada hasil uji yang tersimpan. Reset hanya mengembalikan urutan Karaoke dan layar TV ke awal. Lanjutkan?" : "Semua hasil di daftar atas dihapus untuk semua penguji, dan semua game kembali ke belum dibuka. Lanjutkan?"}</Notice>}
          <div className={css.actions}>
            <ConsoleButton variant={confirming ? "primary" : "secondary"} icon={<RotateCcw size={16} aria-hidden />} disabled={busy || !testing || (confirming && held)} onClick={() => void (confirming ? clear() : ask())}>
              {busy ? confirming ? "Membersihkan" : "Menghitung" : confirming ? "Ya, bersihkan sekarang" : "Reset hasil uji"}
            </ConsoleButton>
            {confirming && <ConsoleButton disabled={busy} onClick={() => setConfirming(false)}>Batal</ConsoleButton>}
          </div>
        </>}
    <div aria-live="polite">{message && <Notice tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>{message.text}</Notice>}</div>
  </Card>;
}
