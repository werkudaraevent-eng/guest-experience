"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { CheckCircle2, Eye, ImageOff, MapPinned, Play, RotateCcw, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, EmptyState, GroupBadge, Pill, useToast } from "@/components/main-wam/ui";
import { gtsGuessRight, gtsNameText, gtsPoints, type GtsAttemptView, type GtsLevelView, type GtsSessionView, type GtsView } from "@/lib/main-wam/gts";
import { closeName, sureName, type NameScore } from "@/lib/main-wam/gts-nama";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest } from "../../peserta/request";
import { LiveLink } from "../../layar/LiveLink";
import css from "../game.module.css";
import { PersonGuess } from "./PersonGuess";

/** The list of sessions asks again this often: the panitia opens a session while everyone waits on this screen. */
const HUB_POLL_MS = 15_000;

function shuffleBoard(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  // Acak deterministik ringan supaya tidak hydration mismatch
  return arr.map((_, i) => (i + 3) % n);
}

/** The level's photo in the phone's cache before the clock starts; false when it cannot be loaded. */
function photoLoaded(url: string): Promise<boolean> {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = url;
  });
}

/** What a typed name earned, for the level on the screen. */
type NameResult = { score: NameScore; points: number };
type PlayResult = { attempt: GtsAttemptView; durationSec: number | null };

/** One piece of the spot's photo: the photo scaled to the grid, shifted to the piece's place. */
function pieceStyle(url: string, grid: number, piece: number): CSSProperties {
  const col = piece % grid;
  const row = Math.floor(piece / grid);
  const step = grid > 1 ? 100 / (grid - 1) : 0;
  return { backgroundImage: `url("${url}")`, backgroundSize: `${grid * 100}% ${grid * 100}%`, backgroundPosition: `${col * step}% ${row * step}%`, backgroundRepeat: "no-repeat" };
}

function sessionPill(session: GtsSessionView): { tone: "success" | "neutral"; text: string } {
  if (session.open) return { tone: "success", text: "Dibuka" };
  if (session.status === "belum") return { tone: "neutral", text: "Belum dibuka" };
  return { tone: "neutral", text: "Ditutup" };
}

/** Guess the Spot (FigCraft halaman 20): sesi dari panitia, 4 tingkat wajib + 1 bonus, tukar keping + tebak spot 1x jawab. Sesi berisi foto teman (Guess the Person): namanya diketik. */
export function GtsScreen({ initial }: { initial: GtsView }) {
  const [view, setView] = useState<GtsView>(initial);
  const [sessionIdx, setSessionIdx] = useState(0);
  const [levelIdx, setLevelIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [board, setBoard] = useState<number[]>(() => shuffleBoard(16));
  const [selected, setSelected] = useState<number | null>(null);
  const [peekUsed, setPeekUsed] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [solved, setSolved] = useState(false);
  const [guessed, setGuessed] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [named, setNamed] = useState<NameResult | null>(null);
  const [samplePoints, setSamplePoints] = useState(0);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const session: GtsSessionView | undefined = view.sessions[sessionIdx];
  const level: GtsLevelView | undefined = session?.levels[levelIdx];
  const grid = level?.grid ?? 4;
  const tileCount = grid * grid;
  const points = view.sample ? samplePoints : view.points;
  const photo = level?.imageUrl ?? null;

  /** The level's state in the view after the server answered. */
  function keepAttempt(sIdx: number, lIdx: number, attempt: GtsAttemptView) {
    setView(prev => {
      const before = prev.sessions[sIdx]?.levels[lIdx]?.attempt;
      const gained = attempt.done && !before?.done ? attempt.points : 0;
      return {
        ...prev,
        points: prev.points + gained,
        sessions: prev.sessions.map((s, i) => (i !== sIdx ? s : { ...s, levels: s.levels.map((l, j) => (j !== lIdx ? l : { ...l, attempt })) })),
      };
    });
  }

  async function refresh() {
    if (view.sample) return;
    try {
      const { data } = await mwRequest<GtsView>(mainWamApi.gts);
      setView(data);
    } catch { /* the screen keeps what it has */ }
  }

  // Only on the list: a level being played is never replaced under the player.
  const waiting = !playing && !view.sample && view.migrated;
  useEffect(() => {
    if (!waiting) return;
    let left = false;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<GtsView>(mainWamApi.gts).then(({ data }) => { if (!left) setView(data); }).catch(() => undefined);
    };
    const timer = window.setInterval(check, HUB_POLL_MS);
    document.addEventListener("visibilitychange", check);
    return () => { left = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [waiting]);

  function resetBoard(target: GtsLevelView) {
    setBoard(shuffleBoard(target.grid * target.grid));
    setSelected(null);
    setPeekUsed(false);
    setPeeking(false);
    setSolved(false);
    setGuessed(null);
    setAnswer(null);
    setNamed(null);
  }

  /** The saved answer of a level on the screen. */
  function showAttempt(attempt: GtsAttemptView) {
    setGuessed(attempt.guessed);
    setAnswer(attempt.answer);
    setNamed({ score: attempt.score ?? 0, points: attempt.points });
  }

  async function startLevel(sIdx: number, nextLevelIdx: number) {
    const target = view.sessions[sIdx]?.levels[nextLevelIdx];
    if (!target || busy) return;
    // On a weak signal the photo comes first: an empty board must not cost the player time.
    if (!view.sample && target.ready && target.imageUrl && !target.attempt?.done) {
      setBusy(true);
      const loaded = await photoLoaded(target.imageUrl);
      setBusy(false);
      if (!loaded) {
        toast.show({ text: "Foto belum bisa dimuat. Periksa sinyal, lalu coba lagi.", tone: "error" });
        void refresh();
        return;
      }
    }
    setSessionIdx(sIdx);
    setLevelIdx(nextLevelIdx);
    resetBoard(target);
    setPlaying(true);
    const done = target.attempt?.done ? target.attempt : null;
    if (done) {
      setBoard(Array.from({ length: target.grid * target.grid }, (_, i) => i));
      setSolved(true);
      showAttempt(done);
      return;
    }
    if (view.sample || !target.ready) return;
    setBusy(true);
    try {
      const { data } = await mwRequest<PlayResult>(mainWamApi.gts, { method: "POST", json: { action: "mulai", sessionId: view.sessions[sIdx].id, level: target.level } });
      keepAttempt(sIdx, nextLevelIdx, data.attempt);
      if (data.attempt.done) {
        setBoard(Array.from({ length: target.grid * target.grid }, (_, i) => i));
        setSolved(true);
        showAttempt(data.attempt);
      }
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      setPlaying(false);
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  function firstOpenLevel(s: GtsSessionView): number {
    const idx = s.levels.findIndex(l => !l.attempt?.done);
    return idx === -1 ? 0 : idx;
  }

  function tapTile(pos: number) {
    if (solved) return;
    if (selected === null) { setSelected(pos); return; }
    if (selected === pos) { setSelected(null); return; }
    const copy = [...board];
    const tmp = copy[selected];
    copy[selected] = copy[pos];
    copy[pos] = tmp;
    setBoard(copy);
    setSelected(null);
    if (copy.every((v, i) => v === i)) {
      setSolved(true);
      toast.show({ text: level?.person ? "Foto tersusun, sekarang tebak orangnya" : "Foto tersusun, silakan tebak nama spot", tone: "success" });
    }
  }

  async function submitGuess(choice: string) {
    if (guessed || !session || !level) return;
    setGuessed(choice);
    if (view.sample) {
      const right = level.sampleAnswer ?? "";
      if (level.person) {
        const score = sureName(choice, { fullName: right }) ?? closeName(choice, { fullName: right });
        const points = gtsPoints(level, 0, score);
        setAnswer(right);
        setNamed({ score, points });
        setSamplePoints(p => p + points);
        toast.show({ text: gtsNameText(score, points), tone: score === 100 ? "success" : "info" });
        return;
      }
      const ok = gtsGuessRight(choice, right);
      const earned = gtsPoints(level, 0, ok);
      setAnswer(right);
      setSamplePoints(p => p + earned);
      toast.show({ text: ok ? `Benar, +${earned} poin` : `Kurang tepat, +${earned} poin susun`, tone: ok ? "success" : "info" });
      return;
    }
    setBusy(true);
    try {
      const { data, message } = await mwRequest<PlayResult>(mainWamApi.gts, { method: "POST", json: { action: "tebak", sessionId: session.id, level: level.level, guess: choice } });
      keepAttempt(sessionIdx, levelIdx, data.attempt);
      // The saved guess, which is the earlier one when this level was answered before.
      showAttempt(data.attempt);
      toast.show({ text: message, tone: data.attempt.correct ? "success" : "info" });
    } catch (error) {
      setGuessed(null);
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  function backToHub() {
    setPlaying(false);
    void refresh();
  }

  const wajib = (s: GtsSessionView) => s.levels.filter(l => l.level < 5).length;
  const bonus = (s: GtsSessionView) => s.levels.some(l => l.level === 5);
  const people = (s: GtsSessionView | undefined) => s?.levels.some(l => l.person) ?? false;
  const intro = playing
    ? (people(session) ? "Susun fotonya, lalu ketik nama orangnya. Satu kali jawab per tingkat." : "Susun foto spot Kota Batu lalu tebak namanya dari 4 pilihan. Satu kali jawab per tingkat.")
    : view.sessions.some(people) ? "Susun fotonya, lalu tebak. Satu kali jawab per tingkat." : "Susun foto spot Kota Batu lalu tebak namanya dari 4 pilihan. Satu kali jawab per tingkat.";

  return (
    <ScreenContent>
      <LiveLink game="guess-the-spot" />
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {view.group && <GroupBadge number={view.group.number} size="s" label={`Kelompok ${view.group.number} ${view.group.name}`} />}
              <div>
                <p className={css.kicker}>GAME 1 · DI KERETA</p>
                <h2 className={css.heading}>Guess the Spot</h2>
              </div>
            </div>
            <Pill tone="primary">{points} poin</Pill>
          </div>
          <p className={css.body}>{intro}</p>
          {view.sample && <Banner tone="warning">Mode demo · data contoh. Hasil tidak disimpan.</Banner>}
          {!view.migrated && <Banner tone="warning">Guess the Spot menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}
          {view.migrated && !view.sample && !view.canPlay && view.sessions.length > 0 && (
            <Banner tone="info">Guess the Spot dimainkan oleh anggota kelompok. Hubungi panitia bila kelompokmu belum tercatat.</Banner>
          )}
        </section>

        {!playing || !session || !level ? (
          <div className={css.stack}>
            {view.migrated && view.sessions.length === 0 && (
              <section className={css.card}>
                <EmptyState icon={MapPinned} size="s" headingLevel={3} title="Sesi belum disiapkan">
                  Panitia sedang menyiapkan sesi dan foto spot. Sesi muncul di sini saat dibuka.
                </EmptyState>
              </section>
            )}
            {view.sessions.map((s, idx) => {
              const pill = sessionPill(s);
              const allDone = s.levels.length > 0 && s.levels.every(l => l.attempt?.done);
              const begun = s.levels.some(l => l.attempt);
              const canStart = s.open && view.canPlay && s.levels.length > 0;
              const label = !s.open
                ? (s.status === "belum" ? "Menunggu panitia" : "Sesi ditutup")
                : !view.canPlay ? "Khusus anggota kelompok"
                  : allDone ? "Lihat hasil" : begun ? "Lanjutkan sesi" : "Mulai sesi";
              return (
                <section key={s.id} className={css.card}>
                  <div className={css.row}>
                    <span className={css.heading}>{s.title}</span>
                    <Pill tone={pill.tone}>{pill.text}</Pill>
                  </div>
                  {view.sessions.some(people) && <p className={css.body}>{people(s) ? "Tebak orang: ketik nama temanmu, tanpa pilihan." : "Tebak tempat: pilih satu dari 4 nama."}</p>}
                  <p className={css.body}>
                    {s.window || "Jadwal dari panitia"} · {people(s) ? `${s.levels.length} foto teman.` : `${wajib(s)} tingkat wajib${bonus(s) ? " dan 1 bonus" : ""} · sekitar 20 menit.`}
                  </p>
                  <Button
                    block
                    disabled={!canStart}
                    loading={busy}
                    icon={<Play />}
                    onClick={() => { void startLevel(idx, firstOpenLevel(s)); }}
                  >
                    {label}
                  </Button>
                </section>
              );
            })}
          </div>
        ) : (
          <section className={css.card}>
            <div className={css.row}>
              <span className={css.kicker}>{session.title} · {level.label}</span>
              <Pill>{level.grid}×{level.grid}</Pill>
            </div>
            <p className={css.body}>Target cepat {Math.floor(level.targetSec / 60)} menit · Susun +{level.pointsFast} · Tebak benar +{level.guessBonus}.</p>

            {!level.ready ? (
              <EmptyState icon={ImageOff} size="s" headingLevel={3} title={level.person ? "Foto belum siap" : "Foto spot belum siap"}>
                Panitia belum mengunggah foto untuk tingkat ini. Lanjut ke tingkat lain atau coba lagi nanti.
              </EmptyState>
            ) : (
              <>
                <div className={css.rowWrap}>
                  <Button
                    size="m"
                    variant="secondary"
                    icon={<Eye />}
                    disabled={(peekUsed && !peeking) || solved}
                    onClick={() => {
                      if (peeking) { setPeeking(false); setPeekUsed(true); }
                      else setPeeking(true);
                    }}
                  >
                    {peeking ? "Tutup intipan" : peekUsed ? "Intipan terpakai" : "Intip foto"}
                  </Button>
                  {view.sample && (
                    <Button size="m" variant="text" icon={<CheckCircle2 />} onClick={() => { setBoard(Array.from({ length: tileCount }, (_, i) => i)); setSolved(true); }}>
                      Selesaikan contoh
                    </Button>
                  )}
                </div>

                <div className={css.puzzleGrid} style={{ gridTemplateColumns: `repeat(${level.grid}, minmax(0, 1fr))` }}>
                  {board.slice(0, tileCount).map((val, pos) => {
                    const piece = peeking ? pos : val;
                    const isSelected = selected === pos;
                    const isRight = peeking || val === pos;
                    const style: CSSProperties | undefined = photo
                      ? { ...pieceStyle(photo, level.grid, piece), ...(isSelected ? { outline: "3px solid var(--mw-primary)", outlineOffset: -3 } : {}) }
                      : undefined;
                    return (
                      <button
                        key={pos}
                        type="button"
                        className={`${css.tileBtn} ${isSelected ? css.tileSelected : isRight ? css.tileCorrect : ""}`}
                        style={style}
                        onClick={() => tapTile(pos)}
                        aria-label={`Keping ${pos + 1}`}
                      >
                        {photo ? null : piece + 1}
                      </button>
                    );
                  })}
                </div>

                {solved && level.person && (
                  <PersonGuess
                    key={`${session.id}-${level.level}`}
                    busy={busy}
                    result={guessed && named ? { guessed, ...named } : null}
                    onSend={name => { void submitGuess(name); }}
                  />
                )}
                {solved && !level.person && (
                  <div className={css.stack}>
                    <p className={css.heading}>Tebak nama spot</p>
                    {level.options.map(opt => (
                      <Button
                        key={opt}
                        block
                        variant={guessed === opt ? (answer === null || gtsGuessRight(opt, answer) ? "primary" : "danger-outline") : "secondary"}
                        disabled={busy || (!!guessed && guessed !== opt)}
                        onClick={() => { void submitGuess(opt); }}
                      >
                        {opt}
                      </Button>
                    ))}
                  </div>
                )}
              </>
            )}

            {(guessed && answer !== null) || !level.ready ? (
              <div className={level.ready ? css.cardSuccess : css.stack}>
                {level.ready && <p className={css.heading}><Trophy size={16} aria-hidden /> Jawaban: {answer}</p>}
                <div className={css.rowWrap}>
                  {levelIdx < session.levels.length - 1 ? (
                    <Button size="m" disabled={busy} onClick={() => { void startLevel(sessionIdx, levelIdx + 1); }}>Lanjut tingkat berikutnya</Button>
                  ) : (
                    <Button size="m" icon={<RotateCcw />} onClick={backToHub}>Kembali ke hub sesi</Button>
                  )}
                  {!level.ready && levelIdx < session.levels.length - 1 && (
                    <Button size="m" variant="text" icon={<RotateCcw />} onClick={backToHub}>Kembali ke hub sesi</Button>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        )}
      </div>
    </ScreenContent>
  );
}
