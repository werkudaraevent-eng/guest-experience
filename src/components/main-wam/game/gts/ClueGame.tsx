"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight, Play } from "lucide-react";
import { Button, initials, TextField, useToast } from "@/components/main-wam/ui";
import type { GtsAttemptView, GtsLevelView, GtsQuestion, GtsSessionView } from "@/lib/main-wam/gts";
import { CLUE_COUNT, cluePoints, cluesPerPerson, CLUE_WORTH, type ClueView } from "@/lib/main-wam/gts-clue";
import { closeName, GUESS_NAME_MAX, plainName, sureName } from "@/lib/main-wam/gts-nama";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest } from "../../peserta/request";
import css from "./clue.module.css";

/*
 * Guess the Person (pemilik, 28 Des 2026, versi yang dipilih dari prototipe): satu sampai lima clue per orang, dibuka satu per satu,
 * nama diketik. The server keeps the turn: which clues are open, what a name is worth and when it is over.
 */

type Step = { attempt: GtsAttemptView; durationSec: number | null; message: string; question?: GtsQuestion };
type Move = { action: "mulai" } | { action: "tebak"; guess: string; clue: number } | { action: "clue"; clue: number } | { action: "menyerah" };

const still = () => typeof matchMedia !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const toTop = () => window.scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
/** How many clues this colleague has. */
const countOf = (level: GtsLevelView) => level.clueCount ?? CLUE_COUNT;
export const clueCounts = (levels: readonly GtsLevelView[]) => levels.map(countOf);
const total = (levels: readonly GtsLevelView[]) => levels.reduce((sum, level) => sum + (level.attempt?.points ?? 0), 0);

/** Mode demo: the same rules on the phone, from the sample's answer; nothing is saved. */
function sampleStep(level: GtsLevelView, move: Move): Step {
  const all = level.sampleClues ?? [], answer = level.sampleAnswer ?? "", open = level.clues?.length ?? 1;
  const turn = (clues: number, message = ""): Step => ({
    attempt: { started: true, done: false, guessed: null, correct: false, points: 0, answer: null }, durationSec: 0, message,
    question: { id: answer, imageUrl: null, person: true, options: [], clueCount: all.length, clues: all.slice(0, clues) },
  });
  const over = (guessed: string, score: 0 | 40 | 70 | 100): Step => ({
    ...turn(open), attempt: { started: true, done: true, guessed, correct: score >= 70, points: cluePoints(open, score), answer, clue: open, score },
  });
  if (move.action === "mulai") return turn(1);
  if (move.action === "menyerah") return over("", 0);
  if (move.action === "clue") return turn(Math.min(all.length, open + 1));
  const score = sureName(move.guess, { fullName: answer }) ?? closeName(move.guess, { fullName: answer });
  if (score >= 70) return over(move.guess, score);
  if (score > 0) return turn(open, "Hampir tepat. Cek lagi ejaannya.");
  return open >= all.length ? over(move.guess, 0) : turn(open + 1, `Bukan ${move.guess}. Clue ${open + 1} terbuka.`);
}

/** A number that runs to its new value; `from` is where it starts the first time. */
function useRunning(value: number, from = value, ms = 600) {
  const [shown, setShown] = useState(from);
  useEffect(() => {
    let first: number | null = null;
    const start = performance.now(), quiet = still();
    let frame = requestAnimationFrame(function step(now) {
      const t = quiet ? 1 : Math.min(1, Math.max(0, (now - start) / ms));
      setShown(before => { first ??= before; return Math.round(first + (value - first) * (1 - (1 - t) ** 3)); });
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

function Face({ level, alt }: { level: GtsLevelView; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a signed storage address
  return level.imageUrl ? <img src={level.imageUrl} alt={alt} /> : null;
}
/** Small, beside the name: the face, or the initials of a colleague without one. */
const SmallFace = ({ level, alt }: { level: GtsLevelView; alt: string }) => level.imageUrl ? <Face level={level} alt={alt} />
  : <b role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined}>{initials(level.attempt?.answer ?? "")}</b>;

/** Everyone in this game: a face (or the initials) appears as soon as its turn is over. */
function Faces({ levels, step }: { levels: GtsLevelView[]; step: number }) {
  const sum = useRunning(total(levels));
  return <div className={css.faces}>
    <ol aria-label={`Orang ${step + 1} dari ${levels.length}`}>
      {levels.map((level, i) => <li key={level.level} aria-current={i === step ? "step" : undefined}>{level.attempt?.done ? <SmallFace level={level} alt={level.attempt.answer ?? ""} /> : i + 1}</li>)}
    </ol>
    <p>Total <b>{sum}</b> poin</p>
  </div>;
}

function ClueCard({ clue, open, count }: { clue: ClueView; open: number; count: number }) {
  const worth = useRunning(CLUE_WORTH[open - 1]);
  return <section className={css.panel}>
    <div className={css.line}><span>Clue {open} dari {count}</span><p aria-live="polite" aria-label={`Bernilai ${CLUE_WORTH[open - 1]} poin`}>Bernilai <b>{worth}</b> poin</p></div>
    <div key={open} className={css.clue}>
      {clue.imageUrl && <div className={css.detail}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage address */}
        <img src={clue.imageUrl} alt="Foto clue" />
      </div>}
      <p>{clue.text}</p>
    </div>
  </section>;
}

/** Clues already read. A photo opens large again when tapped. */
function Earlier({ clues }: { clues: ClueView[] }) {
  const [large, setLarge] = useState(-1);
  if (!clues.length) return null;
  return <section className={css.earlier}>
    <h2>Clue sebelumnya</h2>
    <ol>{clues.map((clue, i) => <li key={i} data-large={large === i || undefined}>
      <span>{i + 1}</span><p>{clue.text}</p>
      {clue.imageUrl && <button type="button" className={css.detail} aria-expanded={large === i} aria-label={large === i ? "Kecilkan foto" : "Perbesar foto"} onClick={() => setLarge(large === i ? -1 : i)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage address */}
        <img src={clue.imageUrl} alt="" />
      </button>}
    </li>)}</ol>
  </section>;
}

/** The face and the name, then the points are counted. */
function Answer({ level, last, busy, onNext }: { level: GtsLevelView; last: boolean; busy: boolean; onNext: () => void }) {
  const attempt = level.attempt!;
  const points = useRunning(attempt.points, 0, 1100);
  const hit = attempt.points > 0, clue = attempt.clue ?? countOf(level);
  return <section className={css.answer}>
    <div className={css.panel}>
      <div className={css.face} data-photo={Boolean(level.imageUrl) || undefined}><Face level={level} alt={attempt.answer ?? ""} /><h2>{attempt.answer}</h2></div>
      <div className={css.line}><span>{hit ? `Tertebak di clue ke-${clue}` : "Belum tertebak"}</span><p aria-live="polite" aria-label={`${attempt.points} poin`}><b>{hit ? `+${points}` : "0"}</b> poin</p></div>
    </div>
    {hit && <p className={css.why}>{attempt.score === 100 ? "Nama lengkap, jadi nilainya penuh." : `Nama panggilan dapat 70% dari ${CLUE_WORTH[clue - 1]} poin. Nama lengkap dapat semuanya.`}</p>}
    <Button block icon={<ChevronRight />} loading={busy} onClick={onNext}>{last ? "Lihat hasil" : "Orang berikutnya"}</Button>
  </section>;
}

/** Cara main, once before the first person; what is said here is not said again while playing. */
function Start({ levels, begun, busy, onStart, onExit }: { levels: GtsLevelView[]; begun: boolean; busy: boolean; onStart: () => void; onExit: () => void }) {
  return <section className={css.start}>
    <div className={css.panel}><div className={css.clue}><p>Kenali rekanmu dari kebiasaannya.</p></div></div>
    <ul>
      <li><b>{levels.length} orang, {cluesPerPerson(clueCounts(levels))} per orang</b><span>Makin lama clue-nya makin mudah. Kadang ada fotonya.</span></li>
      <li><b>Clue pertama bernilai {CLUE_WORTH[0]} poin</b><span>Setiap clue baru mengurangi 20 poin. Salah tebak juga membuka clue berikutnya. Salah di clue terakhir nilainya 0.</span></li>
      <li><b>Nama lengkap nilainya penuh</b><span>Nama panggilan tetap benar, tetapi dapat 70%.</span></li>
    </ul>
    <Button block icon={<Play />} loading={busy} onClick={onStart}>{begun ? "Lanjut ke orang berikutnya" : "Mulai main"}</Button>
    <Button block variant="text" disabled={busy} onClick={onExit}>Kembali ke daftar game</Button>
  </section>;
}

const verdict = (share: number) => share >= 0.8 ? "Kamu hafal betul kebiasaan mereka." : share >= 0.5 ? "Kamu cukup kenal rekanmu." : share > 0 ? "Masih banyak kebiasaan yang belum kamu tahu." : "Ajak mereka ngobrol di kereta, yuk.";
function Result({ levels, onExit }: { levels: GtsLevelView[]; onExit: () => void }) {
  const most = levels.length * CLUE_WORTH[0], sum = useRunning(total(levels), 0, 1200);
  return <section className={css.end}>
    <div className={css.panel}>
      <p className={css.sum} aria-label={`${total(levels)} dari ${most} poin`}><strong>{sum}</strong><span>dari {most} poin</span></p>
      <h2>{verdict(total(levels) / most)}</h2>
    </div>
    <ul>{levels.map(level => <li key={level.level}>
      <span className={css.small}><SmallFace level={level} alt="" /></span>
      <p><b>{level.attempt?.answer}</b><span>{level.attempt?.points ? `Clue ke-${level.attempt.clue}${level.attempt.score === 100 ? "" : ", nama panggilan"}` : "Belum tertebak"}</span></p>
      <strong>{level.attempt?.points ?? 0}</strong>
    </li>)}</ul>
    <Button block variant="secondary" onClick={onExit}>Kembali ke daftar game</Button>
  </section>;
}

export function ClueGame({ session, sample, onStep, onExit }: {
  session: GtsSessionView; sample: boolean;
  /** What the server saved for a level, for the view the whole screen shares. */
  onStep: (levelIdx: number, attempt: GtsAttemptView, question?: GtsQuestion) => void;
  onExit: () => void;
}) {
  const { levels } = session;
  const nextOf = () => { const found = levels.findIndex(level => !level.attempt?.done); return found === -1 ? levels.length : found; };
  // A turn that is on goes on; otherwise Cara main, or the result once everyone was guessed.
  const [step, setStep] = useState(() => { const next = nextOf(); return next === levels.length || levels[next].attempt ? next : -1; });
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<Move["action"] | null>(null);
  const toast = useToast();
  const level: GtsLevelView | undefined = levels[step];

  async function move(index: number, input: Move): Promise<Step | null> {
    if (busy) return null;
    if (sample) {
      const done = sampleStep(levels[index], input);
      onStep(index, done.attempt, done.question);
      return done;
    }
    setBusy(input.action);
    try {
      const { data, message } = await mwRequest<Step>(mainWamApi.gts, { method: "POST", json: { ...input, sessionId: session.id, level: levels[index].level } });
      onStep(index, data.attempt, data.question);
      return { ...data, message };
    } catch (cause) {
      toast.show({ text: failText(cause), tone: "error" });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function go(to: number) {
    if (to < levels.length && !(await move(to, { action: "mulai" }))) return;
    setStep(to); setTyped(""); setError(""); toTop();
  }

  async function play(input: Move) {
    const before = level?.clues?.length ?? 1;
    const done = await move(step, input);
    if (!done) return;
    const opened = (done.question?.clues?.length ?? before) > before;
    if (done.attempt.done && done.attempt.correct) navigator.vibrate?.(10);
    setError(!done.attempt.done && input.action === "tebak" ? done.message : "");
    if (done.attempt.done || opened) { setTyped(""); toTop(); }
  }

  if (step < 0) return <div className={css.game}><Start levels={levels} begun={levels.some(item => item.attempt)} busy={busy !== null} onStart={() => { void go(nextOf()); }} onExit={onExit} /></div>;
  if (!level) return <div className={css.game}><Result levels={levels} onExit={onExit} /></div>;
  const clues = level.clues ?? [], open = Math.max(1, clues.length), ready = Boolean(plainName(typed));
  const send = (event: FormEvent) => { event.preventDefault(); if (ready && !busy) void play({ action: "tebak", guess: typed.trim(), clue: open }); };
  return <div className={css.game}>
    <Faces levels={levels} step={step} />
    {level.attempt?.done ? <Answer key={step} level={level} last={nextOf() === levels.length} busy={busy !== null} onNext={() => { void go(nextOf()); }} /> : <>
      {clues.length > 0 && <ClueCard key={step} clue={clues[open - 1]} open={open} count={countOf(level)} />}
      <form className={css.guess} onSubmit={send}>
        <TextField label="Siapa dia?" value={typed} error={error || undefined} maxLength={GUESS_NAME_MAX} onChange={event => setTyped(event.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="words" enterKeyHint="send" placeholder="Ketik namanya" />
        <Button type="submit" disabled={!ready || busy !== null} loading={busy === "tebak"}>Tebak</Button>
      </form>
      {open < countOf(level) ? <Button block variant="secondary" loading={busy === "clue"} disabled={busy !== null} onClick={() => { void play({ action: "clue", clue: open }); }}>Buka clue {open + 1}, nilainya jadi {CLUE_WORTH[open]}</Button>
        : <Button block variant="text" loading={busy === "menyerah"} disabled={busy !== null} onClick={() => { void play({ action: "menyerah" }); }}>Menyerah, lihat jawabannya</Button>}
      <Earlier key={`e${step}`} clues={clues.slice(0, open - 1)} />
    </>}
  </div>;
}
