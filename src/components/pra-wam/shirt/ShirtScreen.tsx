"use client";

import { ShirtSizePicker } from "@/components/shirt-size/ShirtSizePicker";
import { shirtClosedNote, type ShirtState } from "@/lib/pra-wam/shirt-size";
import { praWamApi } from "@/lib/routes";
import { praWamRequest } from "../api";
import styles from "@/components/shirt-size/shirt-size.module.css";

/**
 * Ukuran kaos on its own page: the picker while the window is open, saving through the person's own
 * API. Closed, a person who chose sees the chart with their size, and one who did not sees why.
 */
export function ShirtScreen({ initial, state }: { initial: string | null; state: ShirtState }) {
  if (state === "buka") return <ShirtSizePicker initial={initial} onSave={async size => { await praWamRequest(praWamApi.shirt, { method: "PUT", json: { size } }); }} />;
  if (initial) return <ShirtSizePicker initial={initial} onSave={async () => undefined} lockedNote={shirtClosedNote(state, initial)} />;
  return <section className={styles.screen} aria-labelledby="shirt-title">
    <header className={styles.head}>
      <small>Ukuran kaos</small>
      <h1 id="shirt-title">{state === "tutup" ? "Pemilihan sudah ditutup" : "Pemilihan belum dibuka"}</h1>
      <p role="status">{state === "tutup" ? "Kalau kamu belum memilih, hubungi panitia." : "Ukuran kaos bisa dipilih di sini begitu panitia membukanya."}</p>
    </header>
  </section>;
}
