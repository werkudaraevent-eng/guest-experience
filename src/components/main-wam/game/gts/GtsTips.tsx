"use client";

import { Eye, MapPinned, Puzzle, Zap } from "lucide-react";
import { Button, List, ListRow } from "@/components/main-wam/ui";
import css from "../game.module.css";

/**
 * Cara main of Guess the Spot, once before it starts and before the clock runs (pemilik, 26 Des 2026: petunjuk di awal saja, supaya
 * layar mainnya tidak ramai). What is said here is not said again while playing.
 */
export function GtsTips({ title, busy, onStart, onBack }: { title: string; busy: boolean; onStart: () => void; onBack: () => void }) {
  return (
    <section className={css.card}>
      <div>
        <p className={css.kicker}>Cara main</p>
        <h2 className={css.heading}>{title}</h2>
      </div>
      <List>
        <ListRow leading={<Puzzle aria-hidden />} title="Susun fotonya" sub="Ketuk dua keping untuk menukar tempatnya." />
        <ListRow leading={<Eye aria-hidden />} title="Intip kalau buntu" sub="1 kali di foto mudah, 2 kali di foto sulit." />
        <ListRow leading={<MapPinned aria-hidden />} title="Tebak nama tempatnya" sub="Pilih satu dari 4 nama." />
        <ListRow leading={<Zap aria-hidden />} title="Cepat dan tepat" sub="Makin cepat tersusun, makin besar poinnya. Jawabanmu hanya bisa dikirim sekali per foto." />
      </List>
      <Button block loading={busy} onClick={onStart}>Mulai, waktu berjalan</Button>
      <Button block variant="text" disabled={busy} onClick={onBack}>Kembali ke daftar game</Button>
    </section>
  );
}
