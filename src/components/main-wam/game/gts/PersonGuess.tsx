"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button, Pill, TextField } from "@/components/main-wam/ui";
import type { GtsAttemptView } from "@/lib/main-wam/gts";
import { GUESS_NAME_MAX, plainName } from "@/lib/main-wam/gts-nama";
import css from "../game.module.css";

const VERDICTS = { 100: { tone: "success", text: "Tepat" }, 50: { tone: "warning", text: "Hampir tepat" }, 0: { tone: "neutral", text: "Belum tepat" } } as const;

/** Guess the Person: the name is typed and sent once. What was typed stays when sending fails. */
export function PersonGuess({ result, busy, onSend }: { result: Pick<GtsAttemptView, "guessed" | "score" | "points"> | null; busy: boolean; onSend: (name: string) => void }) {
  const [name, setName] = useState("");
  if (result) {
    const verdict = VERDICTS[result.score ?? 0];
    return (
      <div className={css.row}>
        <p className={css.body}>Kamu menjawab: {result.guessed}</p>
        <Pill tone={verdict.tone}>{verdict.text} · +{result.points} poin</Pill>
      </div>
    );
  }
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!busy && plainName(name)) onSend(name.trim());
  };
  return (
    <form className={css.stack} onSubmit={send}>
      <TextField
        label="Siapa orang di foto ini?" value={name} onChange={event => setName(event.target.value)} maxLength={GUESS_NAME_MAX} disabled={busy}
        autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="words" enterKeyHint="send"
        help="Nama lengkap atau panggilan sama nilainya. Kamu hanya bisa menjawab sekali."
      />
      <Button block type="submit" icon={<Send />} loading={busy} disabled={!plainName(name)}>{busy ? "Menilai jawaban" : "Kirim jawaban"}</Button>
    </form>
  );
}
