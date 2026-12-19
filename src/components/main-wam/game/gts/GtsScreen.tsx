"use client";

import { useState } from "react";
import { CheckCircle2, Eye, Play, RotateCcw, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, GroupBadge, Pill, useToast } from "@/components/main-wam/ui";
import { SAMPLE_GTS_SESSIONS } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

function shuffleBoard(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  // Acak deterministik ringan supaya tidak hydration mismatch
  return arr.map((_, i) => (i + 3) % n);
}

/** Guess the Spot (FigCraft halaman 20): 2 sesi, 4 tingkat wajib + 1 bonus, tukar keping + tebak spot 1x jawab. */
export function GtsScreen() {
  const [sessionIdx, setSessionIdx] = useState(0);
  const [levelIdx, setLevelIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [board, setBoard] = useState<number[]>(() => shuffleBoard(16));
  const [selected, setSelected] = useState<number | null>(null);
  const [peekUsed, setPeekUsed] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [solved, setSolved] = useState(false);
  const [guessed, setGuessed] = useState<string | null>(null);
  const [points, setPoints] = useState(0);
  const toast = useToast();

  const session = SAMPLE_GTS_SESSIONS[sessionIdx];
  const level = session.levels[levelIdx];
  const tileCount = level.grid * level.grid;

  function startLevel(nextLevelIdx: number) {
    const target = session.levels[nextLevelIdx];
    setLevelIdx(nextLevelIdx);
    setBoard(shuffleBoard(target.grid * target.grid));
    setSelected(null);
    setPeekUsed(false);
    setPeeking(false);
    setSolved(false);
    setGuessed(null);
    setPlaying(true);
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
      toast.show({ text: "Foto tersusun, silakan tebak nama spot", tone: "success" });
    }
  }

  function submitGuess(choice: string) {
    if (guessed) return;
    setGuessed(choice);
    const ok = choice === level.answer;
    const earned = level.pointsFast + (ok ? level.guessBonus : 0);
    setPoints(p => p + earned);
    toast.show({ text: ok ? `Benar, +${earned} poin` : `Kurang tepat, +${level.pointsFast} poin susun`, tone: ok ? "success" : "info" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <GroupBadge number={1} size="s" label="Kelompok 1 Paralayang" />
              <div>
                <p className={css.kicker}>GAME 1 · DI KERETA</p>
                <h2 className={css.heading}>Guess the Spot</h2>
              </div>
            </div>
            <Pill tone="primary">{points} poin</Pill>
          </div>
          <p className={css.body}>Susun foto spot Kota Batu lalu tebak namanya dari 4 pilihan. Satu kali jawab per tingkat.</p>
          <Banner tone="warning">Mode demo · data contoh. Sinkronisasi hasil server menunggu migrasi 202612190003.</Banner>
        </section>

        {!playing ? (
          <div className={css.stack}>
            {SAMPLE_GTS_SESSIONS.map((s, idx) => (
              <section key={s.id} className={css.card}>
                <div className={css.row}>
                  <span className={css.heading}>{s.title}</span>
                  <Pill tone={s.status === "open" ? "success" : "neutral"}>
                    {s.status === "open" ? "Dibuka" : "Belum dibuka"}
                  </Pill>
                </div>
                <p className={css.body}>{s.scheduleHint} · 4 tingkat wajib dan 1 bonus · sekitar 20 menit.</p>
                <Button
                  block
                  disabled={s.status !== "open"}
                  icon={<Play />}
                  onClick={() => { setSessionIdx(idx); startLevel(0); }}
                >
                  {s.status === "open" ? "Mulai sesi" : "Menunggu panitia"}
                </Button>
              </section>
            ))}
          </div>
        ) : (
          <section className={css.card}>
            <div className={css.row}>
              <span className={css.kicker}>{session.title} · {level.label}</span>
              <Pill>{level.grid}×{level.grid}</Pill>
            </div>
            <p className={css.body}>Target cepat {Math.floor(level.targetSec / 60)} menit · Susun +{level.pointsFast} · Tebak benar +{level.guessBonus}.</p>

            <div className={css.rowWrap}>
              <Button
                size="m"
                variant="secondary"
                icon={<Eye />}
                disabled={peekUsed && !peeking}
                onClick={() => {
                  if (peeking) { setPeeking(false); setPeekUsed(true); }
                  else setPeeking(true);
                }}
              >
                {peeking ? "Tutup intipan" : peekUsed ? "Intipan terpakai" : "Intip foto"}
              </Button>
              <Button size="m" variant="text" icon={<CheckCircle2 />} onClick={() => { setBoard(Array.from({ length: tileCount }, (_, i) => i)); setSolved(true); }}>
                Selesaikan contoh
              </Button>
            </div>

            <div className={css.puzzleGrid} style={{ gridTemplateColumns: `repeat(${level.grid}, minmax(0, 1fr))` }}>
              {board.slice(0, tileCount).map((val, pos) => {
                const shown = peeking ? pos + 1 : val + 1;
                const isSelected = selected === pos;
                const isRight = peeking || val === pos;
                return (
                  <button
                    key={pos}
                    type="button"
                    className={`${css.tileBtn} ${isSelected ? css.tileSelected : isRight ? css.tileCorrect : ""}`}
                    onClick={() => tapTile(pos)}
                    aria-label={`Keping ${pos + 1}`}
                  >
                    {shown}
                  </button>
                );
              })}
            </div>

            {solved && (
              <div className={css.stack}>
                <p className={css.heading}>Tebak nama spot</p>
                {level.options.map(opt => (
                  <Button
                    key={opt}
                    block
                    variant={guessed === opt ? (opt === level.answer ? "primary" : "danger-outline") : "secondary"}
                    disabled={!!guessed && guessed !== opt}
                    onClick={() => submitGuess(opt)}
                  >
                    {opt}
                  </Button>
                ))}
              </div>
            )}

            {guessed && (
              <div className={css.cardSuccess}>
                <p className={css.heading}><Trophy size={16} aria-hidden /> Jawaban: {level.answer}</p>
                <div className={css.rowWrap}>
                  {levelIdx < session.levels.length - 1 ? (
                    <Button size="m" onClick={() => startLevel(levelIdx + 1)}>Lanjut tingkat berikutnya</Button>
                  ) : (
                    <Button size="m" icon={<RotateCcw />} onClick={() => setPlaying(false)}>Kembali ke hub sesi</Button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </ScreenContent>
  );
}
