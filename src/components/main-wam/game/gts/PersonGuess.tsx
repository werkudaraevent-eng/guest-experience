"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button, Pill, TextField } from "@/components/main-wam/ui";
import { NAME_VERDICTS, type GtsNameAnswer } from "@/lib/main-wam/gts";
import { GUESS_NAME_MAX, plainName } from "@/lib/main-wam/gts-nama";
import css from "../game.module.css";

const TONES = { 100: "success", 70: "success", 40: "warning", 0: "neutral" } as const;

/**
 * Guess the Person: one field for every colleague in the photo, with an example of an answer, sent once. A full name
 * earns more than a nama panggilan. What was typed stays when sending fails.
 */
export function PersonGuess({ people, example, bonus, result, busy, onSend }: {
  people: number; example?: string; bonus: number; result: { names: GtsNameAnswer[]; points: number } | null; busy: boolean; onSend: (names: string[]) => void;
}) {
  const [names, setNames] = useState<string[]>(() => Array.from({ length: people }, () => ""));
  if (result) {
    return (
      <div className={css.stack}>
        {result.names.map((name, index) => (
          <div key={index} className={css.row}>
            <p className={css.body}>Kamu menjawab: {name.typed}</p>
            <Pill tone={TONES[name.score]}>{NAME_VERDICTS[name.score]}</Pill>
          </div>
        ))}
        <p className={css.body}>Poin tingkat ini: +{result.points}.</p>
      </div>
    );
  }
  const filled = names.map(name => name.trim()).filter(name => plainName(name));
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!busy && filled.length) onSend(filled);
  };
  const short = Math.round(bonus * 0.7);
  const many = people > 1;
  return (
    <form className={css.stack} onSubmit={send}>
      <p className={css.heading}>{many ? `Ada ${people} orang di foto ini` : "Siapa orang di foto ini?"}</p>
      {example && <p className={css.body}>Contoh jawaban: {example}.</p>}
      {names.map((name, index) => (
        <TextField
          key={index} label={many ? `Nama orang ${index + 1}` : "Nama orang di foto"} value={name} maxLength={GUESS_NAME_MAX} disabled={busy}
          onChange={event => setNames(before => before.map((item, at) => (at === index ? event.target.value : item)))}
          autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="words" enterKeyHint={index === people - 1 ? "send" : "next"}
        />
      ))}
      <p className={css.body}>
        {many ? `Semua nama lengkap +${bonus}, semua panggilan +${short}. Urutannya bebas, kosongkan yang tidak kamu tahu.` : `Nama lengkap +${bonus}, panggilan +${short}.`} Kamu hanya bisa menjawab sekali.
      </p>
      <Button block type="submit" icon={<Send />} loading={busy} disabled={!filled.length}>{busy ? "Menilai jawaban" : "Kirim jawaban"}</Button>
    </form>
  );
}
