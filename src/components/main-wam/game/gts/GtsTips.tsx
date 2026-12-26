"use client";

import { Eye, Keyboard, MapPinned, Puzzle, Users, Zap } from "lucide-react";
import { Button, List, ListRow } from "@/components/main-wam/ui";
import { NAME_EXAMPLE } from "@/lib/main-wam/gts-nama";
import css from "../game.module.css";

/**
 * Cara main, once before a game starts and before the clock runs (pemilik, 26 Des 2026: petunjuk di awal saja, supaya
 * layar mainnya tidak ramai). What is said here is not said again while playing.
 */
export function GtsTips({ title, person, group, busy, onStart, onBack }: { title: string; person: boolean; /** Some photo shows more than one colleague. */ group: boolean; busy: boolean; onStart: () => void; onBack: () => void }) {
  return (
    <section className={css.card}>
      <div>
        <p className={css.kicker}>Cara main</p>
        <h2 className={css.heading}>{title}</h2>
      </div>
      <List>
        <ListRow leading={<Puzzle aria-hidden />} title="Susun fotonya" sub="Ketuk dua keping untuk menukar tempatnya." />
        <ListRow leading={<Eye aria-hidden />} title="Intip kalau buntu" sub="1 kali di foto mudah, 2 kali di foto sulit." />
        {person
          ? <ListRow leading={<Keyboard aria-hidden />} title="Ketik nama orangnya" sub={`Boleh panggilan, tetapi nama lengkap nilainya lebih tinggi. Contoh: ${NAME_EXAMPLE}.`} />
          : <ListRow leading={<MapPinned aria-hidden />} title="Tebak nama tempatnya" sub="Pilih satu dari 4 nama." />}
        {group && <ListRow leading={<Users aria-hidden />} title="Ada foto berisi beberapa orang" sub="Urutannya bebas, boleh ada yang kosong." />}
        <ListRow leading={<Zap aria-hidden />} title="Cepat dan tepat" sub="Makin cepat tersusun, makin besar poinnya. Jawabanmu hanya bisa dikirim sekali per foto." />
      </List>
      <Button block loading={busy} onClick={onStart}>Mulai, waktu berjalan</Button>
      <Button block variant="text" disabled={busy} onClick={onBack}>Kembali ke daftar game</Button>
    </section>
  );
}
