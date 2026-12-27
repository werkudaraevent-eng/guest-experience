"use client";

import { useState, type ReactNode } from "react";
import { ChevronUp, Copy, LayoutList, Mic, Minus, Plus, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, FilterChip, IconButton, List, ListRow, Segmented, Sheet, SwitchRow, TextField } from "@/components/main-wam/ui";
import { addCriterion, CRITERIA_MAX, CRITERION_LABEL_MAX, newCriterionId, setEven, weightTotal } from "@/lib/main-wam/penilaian";
import { VOTE_OPTIONS_MAX, VOTE_POINTS_MAX, type VoteBoardSession, type VoteSaveInput, type VoteSettings } from "@/lib/main-wam/vote";
import { asOptions, copyDraft, draftInput, draftProblem, filledOptions, judgeMode, JUDGE_SETTINGS, JURY_BOD_WEIGHT, missingTeams, moveItem, newDraft, newKey, pasteOptions, type JudgeMode, type VoteDraft } from "@/lib/main-wam/vote-draft";
import css from "./vote-control.module.css";

const MINUTES = [3, 5, 10, 15, 30];
const STEP = 5;
const whole = (value: number) => Math.min(100, Math.max(0, Math.round(value) || 0));

/** A percentage for a thumb: down and up by five, or typed. */
function Percent({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <span className={css.stepper}>
      <IconButton icon={<Minus />} label={`Kurangi ${label}`} disabled={value <= 0} onClick={() => onChange(whole(value - STEP))} />
      <input className={css.percent} type="number" inputMode="numeric" min={0} max={100} aria-label={`Persen ${label}`} value={value} onChange={event => onChange(whole(Number(event.target.value)))} />
      <span className={css.unit} aria-hidden>%</span>
      <IconButton icon={<Plus />} label={`Tambah ${label}`} disabled={value >= 100} onClick={() => onChange(whole(value + STEP))} />
    </span>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className={css.group}><h3 className={css.groupTitle}>{title}</h3>{children}</section>;

/**
 * Ubah vote or Vote baru on the panitia's phone: what is judged, how, by whom and on what, as in Admin WAM (the same
 * rules, lib/main-wam/vote-draft.ts), with controls for a thumb. `draft` null and `open`: first pick what to start
 * from. `editing`: the saved vote; while it is open its way of judging stays, everything else can change.
 */
export function VoteEditSheet({ open, start, editing, sessions, teams, flexible, saving, onSave, onClose }: {
  open: boolean;
  /** The draft to begin with; null: choose a starting point first. */
  start: VoteDraft | null;
  editing: VoteBoardSession | null;
  sessions: VoteBoardSession[];
  teams: string[];
  flexible: boolean;
  saving: boolean;
  onSave: (input: VoteSaveInput) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(start);
  const [asking, setAsking] = useState<"buang" | "hapus" | null>(null);
  const [first, setFirst] = useState(start);
  // Opened (again): begin from what it was opened with.
  const [openedWith, setOpenedWith] = useState({ open, start });
  if (openedWith.open !== open || openedWith.start !== start) {
    setOpenedWith({ open, start });
    if (open) { setDraft(start); setFirst(start); setAsking(null); }
  }

  const begin = (next: VoteDraft) => { setDraft(next); setFirst(next); };
  const dirty = draft !== first;
  const close = () => (dirty ? setAsking("buang") : onClose());
  const problem = draft ? draftProblem(draft) : null;
  const lost = (editing?.options ?? []).filter(option => option.voters > 0 && !draft?.options.some(other => other.id === option.id && other.label.trim()));
  const save = () => { if (draft && !problem) onSave(draftInput(draft)); };

  return <>
    <Sheet open={open} onClose={close} locked={saving} title={editing ? "Ubah vote" : "Vote baru"} subtitle={draft ? undefined : "Pilih titik awalnya. Semuanya masih bisa diubah."}
      footer={draft ? <>
        {problem && <p className={css.problem} role="status">{problem}</p>}
        <Button block loading={saving} loadingLabel="Menyimpan" disabled={!!problem} onClick={() => (lost.length ? setAsking("hapus") : save())}>Simpan vote</Button>
      </> : undefined}>
      {draft ? <Fields draft={draft} live={editing?.status === "dibuka"} voted={!!editing && editing.voters + editing.bod > 0} teams={teams} flexible={flexible} onChange={setDraft} /> : (
        <List plain bleed>
          <ListRow icon={<LayoutList />} title="Semua sekaligus" sub="Peserta menilai semua pilihan di satu layar, dengan batas waktu" onClick={() => begin(newDraft(teams))} />
          {flexible && <ListRow icon={<Mic />} title="Penampilan bergiliran" sub="Dinilai satu per satu sesudah tampil, juri BOD 60%" onClick={() => begin(newDraft(teams, "penampilan"))} />}
          {sessions.map(session => <ListRow key={session.id} icon={<Copy />} title={`Salin ${session.title}`} sub="Pilihan dan pengaturannya sama, suaranya kosong" onClick={() => begin(copyDraft(session))} />)}
        </List>
      )}
    </Sheet>
    <ConfirmDialog open={asking === "buang"} history={false} title="Buang perubahan ini?" body="Yang baru kamu isi belum disimpan." confirmLabel="Buang perubahan" cancelLabel="Lanjut mengisi"
      onCancel={() => setAsking(null)} onConfirm={() => { setAsking(null); onClose(); }} />
    <ConfirmDialog open={asking === "hapus"} history={false} tone="danger" title={`Hapus ${lost.map(option => option.label).join(", ")}?`} body="Pilihan ini sudah punya suara. Suaranya ikut terhapus dan tidak bisa dikembalikan." confirmLabel="Hapus dan simpan"
      onCancel={() => setAsking(null)} onConfirm={() => { setAsking(null); save(); }} />
  </>;
}

function Fields({ draft, live, voted, teams, flexible, onChange }: { draft: VoteDraft; live: boolean; voted: boolean; teams: string[]; flexible: boolean; onChange: (next: VoteDraft) => void }) {
  const { options, settings } = draft;
  const { criteria, bodWeight, turns, coe } = settings;
  const set = (over: Partial<VoteDraft>) => onChange({ ...draft, ...over });
  const setSettings = (over: Partial<VoteSettings>) => set({ settings: { ...settings, ...over } });
  const missing = missingTeams(options, teams);
  const minutes = [...new Set([...MINUTES, draft.durationMin])].sort((a, b) => a - b);
  const total = weightTotal(criteria.list);

  return (
    <div className={css.form}>
      <TextField label="Judul vote" placeholder="Kostum terbaik" maxLength={80} autoComplete="off" value={draft.title} onChange={event => set({ title: event.target.value })} />

      <Group title={`Yang dinilai (${filledOptions(options).length})`}>
        <ol className={css.rows}>
          {options.map((option, i) => {
            const name = option.label.trim() || `pilihan ${i + 1}`;
            return (
              <li key={option.key} className={css.row}>
                <input className={css.input} maxLength={60} placeholder="Nama tim, orang, atau karya" aria-label={`Pilihan ${i + 1}`} autoComplete="off" value={option.label}
                  onPaste={event => { const next = pasteOptions(options, i, event.clipboardData.getData("text")); if (next) { event.preventDefault(); set({ options: next }); } }}
                  onChange={event => set({ options: options.map(other => (other.key === option.key ? { ...other, label: event.target.value } : other)) })} />
                <IconButton icon={<ChevronUp />} label={`Naikkan ${name}`} disabled={i === 0} onClick={() => set({ options: moveItem(options, i, i - 1) })} />
                <IconButton icon={<Trash2 />} label={`Hapus ${name}`} onClick={() => set({ options: options.filter(other => other.key !== option.key) })} />
              </li>
            );
          })}
        </ol>
        <div className={css.chips}>
          <Button size="m" variant="secondary" icon={<Plus />} disabled={options.length >= VOTE_OPTIONS_MAX} onClick={() => set({ options: [...options, { key: newKey(), label: "" }] })}>Tambah pilihan</Button>
          {missing.length > 0 && <Button size="m" variant="text" onClick={() => set({ options: [...filledOptions(options), ...asOptions(missing)] })}>{missing.length === teams.length ? "Isi dengan semua tim" : "Lengkapi tim"}</Button>}
          {!voted && options.length > 2 && <Button size="m" variant="text" onClick={() => set({ options: asOptions(["", ""]) })}>Kosongkan</Button>}
        </div>
      </Group>

      <Group title="Cara menilai">
        {flexible && (live ? <p className={css.note}>{turns ? "Bergiliran." : "Semua sekaligus."} Cara menilai bisa diganti sesudah vote ditutup.</p> : (
          <Segmented<"sekaligus" | "giliran"> label="Cara menilai" value={turns ? "giliran" : "sekaligus"} onChange={value => setSettings({ turns: value === "giliran" })}
            options={[{ value: "sekaligus", label: "Sekaligus" }, { value: "giliran", label: "Bergiliran" }]} />
        ))}
        {turns ? <p className={css.note}>Panitia membuka penilaian tiap pilihan sesudah tampil, tanpa batas waktu.</p>
          : live ? <p className={css.note}>Untuk menambah waktu, tekan Tambah 5 menit di layar kendali.</p> : (
            <div className={css.chips} role="group" aria-label="Lama vote dibuka">
              {minutes.map(value => <FilterChip key={value} selected={draft.durationMin === value} onClick={() => set({ durationMin: value })}>{value} menit</FilterChip>)}
            </div>
          )}
      </Group>

      {flexible ? <>
        <Group title="Siapa yang menilai">
          <Segmented<JudgeMode> label="Siapa yang menilai" value={judgeMode(settings)} onChange={value => setSettings(JUDGE_SETTINGS[value])}
            options={[{ value: "setara", label: "Semua setara" }, { value: "persen", label: "Atur persen" }, { value: "juri", label: "COE dan BOD" }]} />
          {coe && <Segmented<"setara" | "persen"> label="Suara juri" value={bodWeight === null ? "setara" : "persen"} onChange={value => setSettings({ bodWeight: value === "setara" ? null : JURY_BOD_WEIGHT })}
            options={[{ value: "setara", label: "Juri setara" }, { value: "persen", label: "Persen COE dan BOD" }]} />}
          {bodWeight === null ? <p className={css.note}>Satu orang satu suara, juri BOD dan {coe ? "juri COE" : "peserta"} sama besar.</p> : <>
            <div className={css.step}><span className={css.stepLabel}>Juri BOD</span><Percent label="juri BOD" value={bodWeight} onChange={value => setSettings({ bodWeight: value })} /></div>
            <div className={css.step}><span className={css.stepLabel}>{coe ? "Juri COE" : "Peserta"}</span><Percent label={coe ? "juri COE" : "peserta"} value={100 - bodWeight} onChange={value => setSettings({ bodWeight: 100 - value })} /></div>
            {(bodWeight === 100 || bodWeight === 0) && <p className={css.note}>{bodWeight ? "Hanya juri BOD yang bisa menilai." : `Hanya ${coe ? "juri COE" : "peserta"} yang bisa menilai.`}</p>}
          </>}
          {coe && <p className={css.note}>Juri menilai semua tim. Peserta tidak ikut menilai dan tidak melihat kriteria atau persennya.</p>}
        </Group>

        <Group title="Kriteria">
          {criteria.list.length === 0 && <p className={css.note}>Tanpa kriteria, setiap pilihan mendapat satu nilai 1 sampai 5.</p>}
          {criteria.list.length > 0 && (
            <ul className={css.rows}>
              {criteria.list.map((item, i) => {
                const update = (over: Partial<typeof item>) => setSettings({ criteria: { ...criteria, list: criteria.list.map(other => (other.id === item.id ? { ...other, ...over } : other)) } });
                return (
                  <li key={item.id}>
                    <div className={css.row}>
                      <input className={css.input} maxLength={CRITERION_LABEL_MAX} placeholder="Nama kriteria" aria-label={`Kriteria ${i + 1}`} autoComplete="off" value={item.label} onChange={event => update({ label: event.target.value })} />
                      <IconButton icon={<Trash2 />} label={`Hapus kriteria ${item.label || i + 1}`} onClick={() => setSettings({ criteria: { ...criteria, list: criteria.list.filter(other => other.id !== item.id) } })} />
                    </div>
                    {!criteria.even && <div className={css.step}><span className={css.note}>Porsinya</span><Percent label={item.label || `kriteria ${i + 1}`} value={item.weight} onChange={weight => update({ weight })} /></div>}
                  </li>
                );
              })}
            </ul>
          )}
          {criteria.list.length > 1 && <SwitchRow title="Atur persen tiap kriteria" sub={criteria.even ? "Sekarang semua kriteria sama besar" : `Jumlah ${total}% dari 100%`} checked={!criteria.even} onChange={on => setSettings({ criteria: setEven(criteria.list, !on) })} />}
          {criteria.list.length < CRITERIA_MAX && <div><Button size="m" variant="secondary" icon={<Plus />} onClick={() => setSettings({ criteria: addCriterion(criteria, newCriterionId()) })}>Tambah kriteria</Button></div>}
        </Group>
        <SwitchRow title="Masuk Klasemen" sub={`Dihitung sesudah vote ditutup, paling banyak ${VOTE_POINTS_MAX.toLocaleString("id-ID")} poin per tim`} checked={settings.standings} onChange={standings => setSettings({ standings })} />
        {voted && <p className={css.note}>Vote ini sudah punya suara. Persen yang diubah langsung menghitung ulang hasilnya.</p>}
      </> : <p className={css.note}>Persen juri, kriteria, dan vote bergiliran menunggu pembaruan sistem. Hubungi tim CoE.</p>}

      <TextField label="Penjelasan untuk peserta" optional maxLength={200} autoComplete="off" value={draft.description} onChange={event => set({ description: event.target.value })} />
    </div>
  );
}
