"use client";

import { useEffect, useRef, useState } from "react";
import { Flag, Minus, Pause, Play } from "lucide-react";
import { useScreenOn, useTick } from "@/components/main-wam/lomba/clock";
import { Banner, Button, ConfirmDialog, GroupBadge, IconButton, Pill, Sheet, TextField } from "@/components/main-wam/ui";
import { expectedTeams, finishProblem, isPoolSlot, leftText, MARK_MAX, parseTime, poolOf, timeText, type Rules, type Slot, type SportPlay } from "@/lib/main-wam/lomba";
import type { ScoreGroup } from "@/lib/main-wam/nilai";
import css from "./skor.module.css";
import { localElapsed, type LocalBout } from "./useBouts";

/**
 * One match at the court: big enough to tap without looking twice. Badminton and basket count points against a clock that
 * runs down; renang measures each kelompok from one start. Nothing ends by itself: the intern says when it is over.
 */
export function ScoreSheet({ open, slot, title, rules, play, bout, groups, locked, saving, offline, onChange, onClose }: {
  open: boolean; slot: Slot; title: string; rules: Rules; play: SportPlay; bout: LocalBout | null; groups: ScoreGroup[]; locked: boolean;
  saving: boolean; offline: boolean; onChange: (bout: LocalBout) => void; onClose: () => void;
}) {
  const expected = expectedTeams(play, slot);
  const size = rules.kind === "skor" ? 2 : 3;
  const [picked, setPicked] = useState<string[] | null>(null);
  const [again, setAgain] = useState(false);
  const going = bout && bout.teams.length > 0 ? bout : null;
  const running = !!going && going.since !== null;
  const now = useTick(running && open, rules.kind === "waktu" ? 50 : 200);
  const elapsed = going ? (now === null ? going.elapsed : localElapsed(going, now)) : 0;
  const over = rules.kind === "skor" && !!going && !going.done && elapsed >= rules.minutes * 60_000;
  useScreenOn(running && open);

  // Once, when the time runs out while this sheet is watching.
  const buzzed = useRef(over);
  useEffect(() => { if (over && !buzzed.current) navigator.vibrate?.([300, 150, 300]); buzzed.current = over; }, [over]);

  const teamOf = (id: string) => groups.find(group => group.id === id);
  const stop = (from: LocalBout): LocalBout => ({ ...from, elapsed: Math.round(localElapsed(from, Date.now())), since: null });
  const footerNote = saving ? (offline ? "Belum tersimpan, dicoba lagi otomatis" : "Menyimpan") : going ? "Tersimpan" : "";

  let body, footer;
  if (!going) {
    const teams = picked ?? expected ?? [];
    const level = slot[0] === "s" && [0, 1].some(at => poolOf(play, at as 0 | 1).level);
    const choosing = !isPoolSlot(slot) && (picked !== null || !expected);
    const toggle = (id: string) => setPicked(teams.includes(id) ? teams.filter(item => item !== id) : teams.length < size ? [...teams, id] : teams);
    const ready = rules.kind === "skor" ? teams.length === 2 : teams.length > 0;
    body = <>
      {choosing
        ? <>
          <Banner tone="info">{level ? "Ada pool yang masih seri. Undi dulu, lalu pilih timnya di sini." : expected ? `Pilih ${size} kelompok yang bertanding.` : "Hasil sebelumnya belum lengkap. Tunggu, atau pilih sendiri timnya."}</Banner>
          <div className={css.picks} role="group" aria-label="Pilih kelompok">
            {groups.map(group => <button key={group.id} type="button" className={css.pick} aria-pressed={teams.includes(group.id)} disabled={!teams.includes(group.id) && teams.length >= size} onClick={() => toggle(group.id)}><GroupBadge number={group.number} size="s" /><span>{group.name}</span></button>)}
          </div>
        </>
        : <ul className={css.lineup}>{teams.map(id => <li key={id}><GroupBadge number={teamOf(id)?.number ?? 0} /><span>{teamOf(id)?.name}</span></li>)}</ul>}
      {!choosing && !isPoolSlot(slot) && !locked && <Button block variant="text" onClick={() => setPicked(teams)}>Ganti kelompok</Button>}
    </>;
    footer = !locked && <Button block icon={<Play />} disabled={!ready} onClick={() => { setPicked(null); onChange({ teams, marks: teams.map(() => (rules.kind === "skor" ? 0 : null)), elapsed: 0, since: Date.now(), done: false }); }}>{rules.kind === "skor" ? "Mulai pertandingan" : "Mulai waktu"}</Button>;
  } else {
    const mark = (at: number, value: number | null): (number | null)[] => going.marks.map((old, index) => (index === at ? value : old));
    // Swimmers still in the water: the clock is stopped first, so nobody loses their time to a slip of the finger.
    const problem = finishProblem(rules, going.marks) ?? (rules.kind === "waktu" && running ? "Hentikan waktunya dulu." : null);
    const fixed = locked || going.done;
    const changed = !!expected && [...expected].sort().join() !== [...going.teams].sort().join();
    const finish = () => onChange({ ...stop(going), done: true });
    body = <>
      {changed && <Banner tone="warning">Menurut hasil sebelumnya, yang bertanding di sini {expected.map(id => teamOf(id)?.name).join(rules.kind === "skor" ? " lawan " : ", ")}. Ulang dari awal kalau timnya salah.</Banner>}
      <div className={css.clock} data-over={over ? "" : undefined}>
        <span className={css.time} role="timer" aria-label={rules.kind === "skor" ? "Sisa waktu" : "Waktu"}>{rules.kind === "skor" ? leftText(rules, elapsed) : timeText(elapsed)}</span>
        {over ? <Pill tone="error">Waktu habis</Pill> : going.done && <Pill tone="success">Selesai</Pill>}
        {!fixed && !over && <Button variant="tonal" size="m" icon={running ? <Pause /> : <Play />} onClick={() => onChange(running ? stop(going) : { ...going, since: Date.now() })}>{running ? (rules.kind === "skor" ? "Jeda" : "Hentikan waktu") : "Lanjutkan"}</Button>}
      </div>
      {rules.kind === "skor"
        ? <div className={css.sides}>{going.teams.map((id, at) => {
          const score = going.marks[at] ?? 0, name = teamOf(id)?.name ?? "";
          const add = (by: number) => onChange({ ...going, marks: mark(at, Math.min(MARK_MAX, Math.max(0, score + by))) });
          return <section key={id} className={css.side} aria-label={name} data-won={going.done && score > (going.marks[1 - at] ?? 0) ? "" : undefined}>
            <GroupBadge number={teamOf(id)?.number ?? 0} /><h3 className={css.sideName}>{name}</h3>
            <output className={css.score} aria-label={`Skor ${name}`}>{score}</output>
            {score >= rules.target && !going.done && <Pill tone="gold">Sampai {rules.target}</Pill>}
            {!fixed && <div className={css.taps}>
              {rules.steps.map(step => <button key={step} type="button" className={css.tap} aria-label={`Tambah ${step} untuk ${name}`} onClick={() => add(step)}>+{step}</button>)}
              <IconButton icon={<Minus />} label={`Kurangi 1 dari ${name}`} variant="tonal" disabled={score === 0} onClick={() => add(-1)} />
            </div>}
          </section>;
        })}</div>
        : <ul className={css.lanes}>{going.teams.map((id, at) => {
          const ms = going.marks[at], name = teamOf(id)?.name ?? "";
          return <li key={id} className={css.lane}>
            <GroupBadge number={teamOf(id)?.number ?? 0} size="s" /><span className={css.laneName}>{name}</span>
            {running && ms === null && !fixed
              ? <button type="button" className={css.finish} aria-label={`${name} finis`} onClick={() => {
                const marks = mark(at, Math.max(10, Math.round(localElapsed(going, Date.now()))));
                // The last one in stops the clock.
                onChange(marks.every(value => value !== null) ? { ...stop(going), marks } : { ...going, marks });
              }}><Flag aria-hidden />Finis</button>
              : running || fixed ? <span className={css.laneTime}>{ms === null ? "Tidak ada waktu" : timeText(ms)}</span>
                : <TimeField key={String(ms)} name={name} ms={ms} onChange={value => onChange({ ...going, marks: mark(at, value) })} />}
          </li>;
        })}</ul>}
      {!running && !fixed && rules.kind === "waktu" && <p className={css.note}>Waktu bisa diganti dengan catatan juri. Kosongkan kalau kelompoknya tidak finis.</p>}
      {!fixed && problem && !running && <p className={css.note} role="status">{problem}</p>}
      {going.done && !locked && <Button block variant="secondary" onClick={() => onChange({ ...going, done: false })}>{rules.kind === "skor" ? "Ubah skor" : "Ubah waktu"}</Button>}
      {!locked && <Button block variant="danger-text" onClick={() => setAgain(true)}>Ulang dari awal</Button>}
    </>;
    footer = !fixed ? <Button block disabled={!!problem} onClick={finish}>{rules.kind === "skor" && !problem ? `Selesai, ${teamOf(going.teams[(going.marks[0] ?? 0) > (going.marks[1] ?? 0) ? 0 : 1])?.name} menang` : "Selesai"}</Button> : <Button block variant="secondary" onClick={onClose}>Kembali ke daftar</Button>;
  }

  return <>
    <Sheet open={open} onClose={onClose} title={title} subtitle={<span role="status">{footerNote || (rules.kind === "skor" ? `Sampai ${rules.target} poin, paling lama ${rules.minutes} menit` : "Ketuk Finis saat tiap kelompok sampai")}</span>} footer={footer || undefined}>
      <div className={css.body}>{body}</div>
    </Sheet>
    <ConfirmDialog open={again} tone="danger" title="Ulang dari awal?" body="Skor dan waktu pertandingan ini dihapus. Pertandingan lain tidak berubah." confirmLabel="Hapus dan ulang" onCancel={() => setAgain(false)}
      onConfirm={() => { setAgain(false); setPicked(null); onChange({ teams: [], marks: [], elapsed: 0, since: null, done: false }); }} />
  </>;
}

/** A time typed over the measured one: kept when it reads as a time, or empty for none. */
function TimeField({ name, ms, onChange }: { name: string; ms: number | null; onChange: (ms: number | null) => void }) {
  const [text, setText] = useState(ms === null ? "" : timeText(ms));
  const value = text.trim() === "" ? null : parseTime(text);
  const wrong = text.trim() !== "" && value === null;
  return <TextField label={`Waktu ${name}`} inputMode="text" autoComplete="off" placeholder="0:41,32" className={css.field} value={text} error={wrong ? "Tulis seperti 0:41,32" : undefined}
    onChange={event => setText(event.target.value)} onBlur={() => { if (!wrong && value !== ms && text !== (ms === null ? "" : timeText(ms))) onChange(value); }} />;
}
