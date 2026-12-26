"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button, Pill, TextField } from "@/components/main-wam/ui";
import { NAME_VERDICTS, type GtsNameAnswer } from "@/lib/main-wam/gts";
import { GUESS_NAME_MAX, plainName } from "@/lib/main-wam/gts-nama";
import css from "../game.module.css";

const TONES = { 100: "success", 70: "success", 40: "warning", 0: "neutral" } as const;

/**
 * Guess the Person: one field for every colleague in the photo, sent once. The rules stand in Cara main (GtsTips); only
 * an example the panitia wrote for this photo is shown here. What was typed stays when sending fails.
 */
export function PersonGuess({ people, example, result, busy, onSend }: {
  people: number; example?: string; result: GtsNameAnswer[] | null; busy: boolean; onSend: (names: string[]) => void;
}) {
  const [names, setNames] = useState<string[]>(() => Array.from({ length: people }, () => ""));
  if (result) {
    return (
      <div className={css.stack}>
        {result.map((name, index) => (
          <div key={index} className={css.row}>
            <p className={css.body}>{name.typed}</p>
            <Pill tone={TONES[name.score]}>{NAME_VERDICTS[name.score]}</Pill>
          </div>
        ))}
      </div>
    );
  }
  const filled = names.map(name => name.trim()).filter(name => plainName(name));
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!busy && filled.length) onSend(filled);
  };
  const many = people > 1;
  return (
    <form className={css.stack} onSubmit={send}>
      {many && <p className={css.heading}>Ada {people} orang di foto ini</p>}
      {example && <p className={css.body}>Contoh: {example}</p>}
      {names.map((name, index) => (
        <TextField
          key={index} label={many ? `Orang ${index + 1}` : "Siapa orang di foto ini?"} value={name} maxLength={GUESS_NAME_MAX} disabled={busy}
          onChange={event => setNames(before => before.map((item, at) => (at === index ? event.target.value : item)))}
          autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="words" enterKeyHint={index === people - 1 ? "send" : "next"}
        />
      ))}
      <Button block type="submit" icon={<Send />} loading={busy} disabled={!filled.length}>{busy ? "Menilai jawaban" : "Kirim jawaban"}</Button>
    </form>
  );
}
