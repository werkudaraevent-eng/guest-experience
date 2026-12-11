"use client";

import { ArrowUp, MessageCircleQuestion, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ASK_QUESTION_MAX, askStarters, type AskAnswer, type AskTurn } from "@/lib/pra-wam/tanya";
import { praWamApi } from "@/lib/routes";
import { errorText, praWamRequest } from "../api";
import css from "./tanya.module.css";

export type Turn = AskTurn & { sources?: string[] };

/** One question to the server with the turns before it. */
async function askServer(question: string, history: AskTurn[]): Promise<AskAnswer> {
  const { data } = await praWamRequest<AskAnswer>(praWamApi.ask, { method: "POST", json: { question, history } });
  return data;
}

/**
 * Tanya data (10 Des 2026): BoD asks about WAM in their own words. The answer comes from what the app holds and
 * lists where it came from. The conversation stays on this screen only: leaving or "Percakapan baru" clears it.
 */
/** `initial` and `answerWith` are for the prototype (/dev-preview/tanya) only: a conversation to show, and an answer that needs no server. */
export function TanyaData({ initial = [], answerWith = askServer }: { initial?: Turn[]; answerWith?: (question: string, history: AskTurn[]) => Promise<AskAnswer> }) {
  const uid = useId();
  const [turns, setTurns] = useState<Turn[]>(initial);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; question: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [turns.length, busy, problem]);

  async function ask(question: string, before: Turn[]) {
    setBusy(true);
    setProblem(null);
    try {
      const data = await answerWith(question, before.map(({ role, text }) => ({ role, text })).slice(-10));
      setTurns(current => [...current, { role: "assistant", text: data.answer, sources: data.sources }]);
    } catch (error) {
      setProblem({ text: errorText(error), question });
    } finally {
      setBusy(false);
      field.current?.focus();
    }
  }

  function send(raw: string) {
    const question = raw.trim();
    if (question.length < 2 || busy) return;
    // A question that failed stays on screen until the next one; it is not part of the conversation.
    const before = problem ? turns.slice(0, -1) : turns;
    setTurns([...before, { role: "user", text: question }]);
    setDraft("");
    void ask(question, before);
  }

  function retry() {
    if (!problem || busy) return;
    // The question is already on screen; ask again with the turns before it.
    const before = turns.slice(0, turns.length - 1);
    void ask(problem.question, before);
  }

  return <div className={css.screen}>
    <header className={css.head}>
      <small>Hanya baca · BOD</small>
      <h1>Tanya data</h1>
      <p>Jawaban hanya dari data WAM yang boleh Anda lihat. Di bawah tiap jawaban tertera sumbernya, periksa itu untuk keputusan penting. Pertanyaan dan data yang diambil dikirim ke penyedia AI yang dipilih admin.</p>
    </header>

    {turns.length === 0
      ? <div className={css.starters}>
        <p>Mulai dari salah satu ini, atau tulis sendiri:</p>
        {askStarters.map(text => <button key={text} type="button" className={css.starter} onClick={() => send(text)} disabled={busy}><MessageCircleQuestion aria-hidden />{text}</button>)}
      </div>
      : <button type="button" className={css.reset} onClick={() => { setTurns([]); setProblem(null); setDraft(""); }} disabled={busy}><RotateCcw aria-hidden />Percakapan baru</button>}

    <ol className={css.thread} aria-label="Percakapan" aria-live="polite">
      {turns.map((turn, index) => <li key={index} className={`${css.turn} ${turn.role === "user" ? css.me : css.assistant}`}>
        <span className={css.visually}>{turn.role === "user" ? "Anda:" : "Asisten:"}</span>
        <div className={css.bubble}>{turn.text}</div>
        {turn.role === "assistant" && (turn.sources?.length
          ? <ul className={css.sources} aria-label="Sumber data"><li>Sumber:</li>{turn.sources.map(source => <li key={source}>{source}</li>)}</ul>
          : <p className={css.noSource}>Tanpa sumber data: tidak ada data WAM yang dipakai untuk jawaban ini.</p>)}
      </li>)}
    </ol>

    {busy && <div className={css.waiting} role="status"><span className={css.dots} aria-hidden><i /><i /><i /></span>Mencari di data WAM…</div>}
    {problem && !busy && <div className={css.problem} role="alert"><span>{problem.text}</span><button type="button" className={css.retry} onClick={retry}>Coba lagi</button></div>}

    <form className={css.composer} onSubmit={event => { event.preventDefault(); send(draft); }}>
      <label className={css.visually} htmlFor={`${uid}-q`}>Pertanyaan tentang data WAM</label>
      <textarea
        ref={field} id={`${uid}-q`} rows={1} value={draft} maxLength={ASK_QUESTION_MAX} placeholder="Tanya tentang data WAM…" enterKeyHint="send"
        onChange={event => setDraft(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(draft); } }}
      />
      <button type="submit" className={css.send} disabled={busy || draft.trim().length < 2} aria-label="Kirim pertanyaan"><ArrowUp aria-hidden /></button>
    </form>
    <p className={`${css.hint} ${css.count}`}>{draft.length > ASK_QUESTION_MAX - 200 ? `${draft.length}/${ASK_QUESTION_MAX}` : "Enter kirim · Shift+Enter baris baru"}</p>
    <div ref={end} />
  </div>;
}
