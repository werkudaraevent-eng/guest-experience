"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Banner, IconButton, Sheet, SrOnly, TextField } from "@/components/main-wam/ui";
import { MOXY_NAME, TANYA_QUESTION_MAX, TANYA_QUESTION_MIN, TANYA_STARTERS, historyFor, type TanyaAnswer, type TanyaRole, type TanyaTurn } from "@/lib/main-wam/tanya";
import { mainWamApi } from "@/lib/routes";
import { MoxyAvatar } from "./MoxyAvatar";
import css from "./tanya.module.css";

export type AnswerWith = (question: string, history: TanyaTurn[]) => Promise<TanyaAnswer>;
/** A conversation to start from: for the prototype (/dev-preview/wam2026/peserta/tanya) only. */
export type TanyaInitial = { turns?: TanyaTurn[]; busy?: boolean; problem?: string };

const name = { name: MOXY_NAME };

/** One question to the server with the last 2 turns; the server's own sentence on a refusal. */
async function askServer(question: string, history: TanyaTurn[]): Promise<TanyaAnswer> {
  const response = await fetch(mainWamApi.ask, {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, history }),
  });
  const body = await response.json().catch(() => null) as { ok?: boolean; data?: TanyaAnswer; message?: string } | null;
  if (!response.ok || !body?.ok || !body.data?.answer) throw new Error(body?.message || "");
  return body.data;
}

/** One of Moxy's bubbles, the avatar beside it. */
function EmaSays({ children, typing = false }: { children: ReactNode; typing?: boolean }) {
  const t = useT();
  return <li className={`${css.turn} ${css.ema}`}>
    <MoxyAvatar typing={typing} />
    <SrOnly>{t("tanya.assistant", name)}</SrOnly>
    <div className={css.bubble}>{children}</div>
  </li>;
}

/**
 * The conversation inside the sheet, like an AI chat app: Moxy greets, offers the role's starters, and answers on
 * the left; the person's questions are on the right. It lives only while the sheet is open (Sheet draws its children
 * only then), so closing it clears every turn, the draft and any error.
 */
function TanyaChat({ role, who, answerWith, initial }: { role: TanyaRole; who?: string; answerWith: AnswerWith; initial?: TanyaInitial }) {
  const t = useT();
  const [turns, setTurns] = useState<TanyaTurn[]>(initial?.turns ?? []);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(initial?.busy ?? false);
  const [problem, setProblem] = useState<{ text: string; question: string } | null>(
    initial?.problem ? { text: initial.problem, question: initial.turns?.at(-1)?.text ?? "" } : null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [turns.length, busy, problem]);

  async function ask(question: string, before: TanyaTurn[]) {
    setBusy(true);
    setProblem(null);
    try {
      const data = await answerWith(question, historyFor(before));
      setTurns(current => [...current, { role: "assistant", text: data.answer }]);
    } catch (error) {
      const said = error instanceof Error ? error.message.trim() : "";
      setProblem({ text: said || t("tanya.error"), question });
    } finally {
      setBusy(false);
    }
  }

  function send(raw: string) {
    const question = raw.trim();
    if (question.length < TANYA_QUESTION_MIN || busy) return;
    // A question that failed stays on screen until the next one; it is not part of the conversation.
    const before = problem ? turns.slice(0, -1) : turns;
    setTurns([...before, { role: "user", text: question }]);
    setDraft("");
    void ask(question, before);
  }

  function retry() {
    if (!problem || busy) return;
    void ask(problem.question, turns.slice(0, -1));
  }

  return <>
    <ol className={css.thread} aria-label={t("tanya.thread")} aria-live="polite">
      <EmaSays>{`${who ? t("tanya.helloName", { who }) : t("tanya.hello")} ${t(role === "navigator" ? "tanya.greetingNavigator" : role === "bod" ? "tanya.greetingBod" : "tanya.greeting", name)}`}</EmaSays>
      {turns.map((turn, index) => turn.role === "user"
        ? <li key={index} className={`${css.turn} ${css.me}`}><SrOnly>{t("tanya.you")}</SrOnly><div className={css.bubble}>{turn.text}</div></li>
        : <EmaSays key={index}>{turn.text}</EmaSays>)}
      {busy && <EmaSays typing><span className={css.dots} role="status" aria-label={t("tanya.loading", name)}><i /><i /><i /></span></EmaSays>}
    </ol>

    {turns.length === 0 && !busy && <ul className={css.chips} aria-label={t("tanya.startersTitle")}>
      {TANYA_STARTERS[role].map(key => <li key={key}><button type="button" className={css.chip} onClick={() => send(t(key))}>{t(key)}</button></li>)}
    </ul>}

    {problem && !busy && <div className={css.problem} role="alert">
      <Banner tone="error" action={{ label: t("tanya.retry"), onClick: retry }}>{problem.text}</Banner>
    </div>}

    <form className={css.composer} onSubmit={event => { event.preventDefault(); send(draft); }}>
      <TextField className={css.field} label={t("tanya.field")} value={draft} maxLength={TANYA_QUESTION_MAX} placeholder={t("tanya.placeholder")}
        enterKeyHint="send" autoComplete="off" onChange={event => setDraft(event.target.value)} />
      <IconButton className={css.send} variant="filled" icon={<ArrowUp />} label={t("tanya.send")} disabled={busy || draft.trim().length < TANYA_QUESTION_MIN} onClick={() => send(draft)} />
    </form>
    <p className={css.note}>{t("tanya.note")}</p>
    <div ref={end} />
  </>;
}

/** The Moxy sheet. Closing it throws the conversation away (no history kept anywhere). */
export function TanyaSheet({ open, onClose, role, who, answerWith = askServer, initial }: {
  open: boolean;
  onClose: () => void;
  role: TanyaRole;
  /** The person's nama panggilan, for Moxy's greeting. */
  who?: string;
  /** For the prototype and tests: an answer that needs no server. */
  answerWith?: AnswerWith;
  initial?: TanyaInitial;
}) {
  const t = useT();
  return <Sheet open={open} onClose={onClose} title={MOXY_NAME} subtitle={t("tanya.subtitle")}>
    <TanyaChat role={role} who={who} answerWith={answerWith} initial={initial} />
  </Sheet>;
}

/** Beranda's entry: a round floating button above the tab bar (Moxy's avatar), and its sheet. */
export function TanyaAiAction({ role, who, answerWith, initial, defaultOpen = false }: {
  role: TanyaRole;
  who?: string;
  answerWith?: AnswerWith;
  initial?: TanyaInitial;
  /** The prototype opens with the sheet up. */
  defaultOpen?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  return <>
    {!open && <button type="button" className={css.entry} aria-label={t("tanya.button", name)} aria-haspopup="dialog" onClick={() => setOpen(true)}><MoxyAvatar size={36} /></button>}
    <TanyaSheet open={open} onClose={() => setOpen(false)} role={role} who={who} answerWith={answerWith} initial={initial} />
  </>;
}
