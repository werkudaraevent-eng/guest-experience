"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Banner, Button, ConfirmDialog, GroupBadge, Sheet, TextField } from "@/components/main-wam/ui";
import { expectedTeams, finishProblem, heatPlaces, isPoolSlot, MARK_MAX, parseTime, timeText, winnerOf, type Rules, type Slot, type SportPlay } from "@/lib/main-wam/lomba";
import type { ScoreGroup } from "@/lib/main-wam/nilai";
import css from "./skor.module.css";
import type { LocalBout } from "./useBouts";

const parsePoints = (text: string) => (/^\d{1,2}$/.test(text.trim()) && Number(text) <= MARK_MAX ? Number(text) : null);
/** Who won a match that is over, first to last, as it was saved. */
function savedOrder(rules: Rules, bout: LocalBout | null): string[] {
  if (!bout?.done) return [];
  const kept = { ...bout, rev: 0, at: null };
  if (rules.kind === "waktu") return heatPlaces(kept).map(row => row.id);
  const winner = winnerOf(kept);
  return winner ? [winner, ...bout.teams.filter(id => id !== winner)] : [];
}

/**
 * The result of one match without keeping its score live (owner, 30 Dec 2026: "versi isi langsung yang menang nya"): tap who
 * won. The points, or the times of renang, are welcome and may stay empty; once they are there, they say who won.
 */
export function DirectSheet({ open, slot, title, rules, play, bout, groups, locked, onSave, onClose }: {
  open: boolean; slot: Slot; title: string; rules: Rules; play: SportPlay; bout: LocalBout | null; groups: ScoreGroup[]; locked: boolean;
  onSave: (bout: LocalBout) => void; onClose: () => void;
}) {
  const swim = rules.kind === "waktu", size = swim ? 3 : 2;
  const saved = bout && bout.teams.length > 0 ? bout : null;
  const expected = expectedTeams(play, slot);
  const textOf = (mark: number | null | undefined) => (mark === null || mark === undefined || (saved && !saved.done && !swim && saved.marks.every(value => !value)) ? "" : swim ? timeText(mark) : String(mark));
  const [teams, setTeams] = useState<string[]>(saved?.teams ?? expected ?? []);
  const [picking, setPicking] = useState(!saved && !expected);
  const [order, setOrder] = useState<string[]>(() => savedOrder(rules, saved));
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries((saved?.teams ?? []).map((id, at) => [id, textOf(saved?.marks[at])])));
  const [clearing, setClearing] = useState(false);

  const teamOf = (id: string) => groups.find(group => group.id === id);
  const nameOf = (id: string) => teamOf(id)?.name ?? "";
  const full = swim ? teams.length > 0 : teams.length === size;
  const typed = teams.map(id => (texts[id] ?? "").trim());
  const marks = typed.map(text => (text === "" ? null : swim ? parseTime(text) : parsePoints(text)));
  const wrong = typed.map((text, at) => text !== "" && marks[at] === null);
  const numbers = typed.some(Boolean);
  const complete = swim ? !wrong.some(Boolean) : marks.every(mark => mark !== null);
  const draw = numbers && complete ? finishProblem(rules, marks) : null;
  const counted = numbers && complete && !draw ? savedOrder(rules, { teams, marks, elapsed: 0, since: null, done: true }) : [];
  const shown = numbers ? counted : order.filter(id => teams.includes(id));
  const problem = !full ? `Pilih ${size} kelompok dulu.`
    : wrong.some(Boolean) ? (swim ? "Tulis waktunya seperti 0:41,32." : `Isi skor dengan angka 0 sampai ${MARK_MAX}.`)
      : numbers && !complete ? "Isi skor keduanya, atau kosongkan keduanya."
        : draw ? "Skornya seri. Periksa lagi, atau kosongkan skornya lalu pilih pemenangnya."
          : !shown.length ? null : swim && !numbers && shown.length < teams.length ? "Yang tidak diketuk dianggap tidak finis." : null;
  const ready = full && shown.length > 0 && !wrong.some(Boolean);
  const lineup = !!saved && !!expected && [...expected].sort().join() !== [...saved.teams].sort().join();

  const pickTeam = (id: string) => { setTeams(teams.includes(id) ? teams.filter(item => item !== id) : [...teams, id]); setOrder([]); };
  const pickWinner = (id: string) => setOrder(swim ? (shown.includes(id) ? shown.filter(item => item !== id) : [...shown, id]) : [id, ...teams.filter(item => item !== id)]);
  function save() {
    onSave({ teams, elapsed: saved?.elapsed ?? 0, since: null, done: true, ...(numbers ? { marks } : { marks: teams.map(() => null), order: shown }) });
    onClose();
  }

  return <>
    <Sheet open={open} onClose={onClose} title={title} subtitle={swim ? "Ketuk sesuai urutan finis. Waktunya boleh dikosongkan." : "Ketuk yang menang. Skornya boleh dikosongkan."}
      footer={locked ? undefined : <Button block disabled={!ready} onClick={save}>{ready && !swim ? `Simpan, ${nameOf(shown[0])} menang` : "Simpan hasil"}</Button>}>
      <div className={css.body}>
        {saved && !saved.done && !locked && <Banner tone="warning">Pertandingan ini sedang dicatat. Menyimpan di sini langsung menyelesaikannya.</Banner>}
        {lineup && !locked && <Banner tone="warning">Menurut hasil sebelumnya, yang bertanding di sini {expected!.map(nameOf).join(swim ? ", " : " lawan ")}. Ganti kelompoknya kalau salah.</Banner>}
        {picking
          ? <fieldset className={css.group}>
            <legend>Siapa yang bertanding?</legend>
            {!expected && <p className={css.note}>Belum bisa ditentukan dari hasil sebelumnya, jadi pilih sendiri {size} kelompoknya.</p>}
            <div className={css.picks}>{groups.map(group => <button key={group.id} type="button" className={css.pick} aria-pressed={teams.includes(group.id)} disabled={locked || (!teams.includes(group.id) && teams.length >= size)} onClick={() => pickTeam(group.id)}><GroupBadge number={group.number} size="s" /><span>{group.name}</span></button>)}</div>
          </fieldset>
          : !isPoolSlot(slot) && !locked && <Button block variant="text" onClick={() => setPicking(true)}>Ganti kelompok</Button>}
        {full && <>
          <fieldset className={css.group}>
            <legend>{swim ? "Urutan finis" : "Siapa yang menang?"}</legend>
            <div className={swim ? css.finishers : css.picks}>{teams.map(id => {
              const at = shown.indexOf(id), won = swim ? at >= 0 : at === 0;
              return <button key={id} type="button" className={css.pick} aria-pressed={won} disabled={locked || numbers} data-fixed={numbers && won ? "" : undefined} onClick={() => pickWinner(id)}>
                <GroupBadge number={teamOf(id)?.number ?? 0} size="s" /><span>{nameOf(id)}</span>{won && (swim ? <strong className={css.rank}>Ke-{at + 1}</strong> : <Check aria-hidden className={css.rank} />)}
              </button>;
            })}</div>
            {numbers && <p className={css.note}>{swim ? "Urutannya mengikuti waktu di bawah." : "Pemenangnya mengikuti skor di bawah."}</p>}
          </fieldset>
          <fieldset className={css.group}>
            <legend>{swim ? "Waktu (boleh kosong)" : "Skor (boleh kosong)"}</legend>
            <div className={swim ? css.finishers : css.pair}>{teams.map((id, at) => <TextField key={id} label={nameOf(id)} inputMode={swim ? "text" : "numeric"} autoComplete="off" maxLength={8} placeholder={swim ? "0:41,32" : undefined} disabled={locked}
              value={texts[id] ?? ""} error={wrong[at] ? (swim ? "Tulis seperti 0:41,32" : "Angka saja") : undefined} onChange={event => { const { value } = event.target; setTexts(current => ({ ...current, [id]: value })); }} />)}</div>
          </fieldset>
        </>}
        {!locked && <p className={css.note} role="status">{problem ?? ""}</p>}
        {saved && !locked && <Button block variant="danger-text" onClick={() => setClearing(true)}>Hapus hasil</Button>}
      </div>
    </Sheet>
    <ConfirmDialog open={clearing} tone="danger" title="Hapus hasil pertandingan ini?" body="Skor dan pemenangnya dikosongkan. Pertandingan lain tidak berubah." confirmLabel="Hapus hasil" onCancel={() => setClearing(false)}
      onConfirm={() => { setClearing(false); onSave({ teams: [], marks: [], elapsed: 0, since: null, done: false }); onClose(); }} />
  </>;
}
