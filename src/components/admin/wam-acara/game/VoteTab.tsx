"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronUp, Copy, Pencil, Plus, Trash2, Vote } from "lucide-react";
import type { GameAction, GameAdminData, GameStatus } from "@/lib/main-wam/admin/game-data";
import { criteriaText, CRITERIA_MAX, newCriterionId } from "@/lib/main-wam/penilaian";
import { isPlainVote, judgesText, VOTE_OPTIONS_MAX, VOTE_POINTS_MAX, type VoteSettings } from "@/lib/main-wam/vote";
import { asOptions, copyDraft, draftInput, draftProblem, editDraft, filledOptions, judgeMode, JUDGE_SETTINGS, JURY_BOD_WEIGHT, missingTeams, moveItem, newDraft, newKey, pasteOptions, type VoteDraft } from "@/lib/main-wam/vote-draft";
import { mainWamPath } from "@/lib/routes";
import base from "./game-admin.module.css";
import { Choice, CriteriaFields, SidesFields } from "./PenilaianEditor";
import css from "./penilaian-editor.module.css";

/*
 * Admin → Game dan WLM → Vote. One vote for anything: what is judged (the kelompok or any names), all at once or in
 * turns, one score or several criteria, and the share of the BOD jury. A new one starts empty, from the way a stage show
 * is judged, or as a copy of an earlier one.
 */

const STATUS_LABELS: Record<GameStatus, string> = { belum: "Belum dibuka", dibuka: "Dibuka", selesai: "Selesai" };
type Draft = VoteDraft & { status: GameStatus; voters: number };
const fresh = { status: "belum" as const, voters: 0 };
const settingsText = (s: VoteSettings) =>
  [s.turns ? "Bergiliran" : "Sekaligus", judgesText(s), s.criteria.list.length ? criteriaText(s.criteria) : "satu nilai 1 sampai 5", ...(s.standings ? ["masuk Klasemen"] : [])].join(" · ");

export function VoteTab({ data, busy, send, remove }: {
  data: GameAdminData;
  busy: boolean;
  send: (action: GameAction, done: string) => Promise<boolean>;
  remove: (title: string, body: string, confirmLabel: string, action: GameAction, done: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const teams = data.groups.map(group => group.name);

  async function save(value: Draft) {
    const ok = await send({ action: "vote_save", ...draftInput(value), status: value.status }, `Vote "${value.title}" disimpan.`);
    if (ok) setDraft(null);
  }

  return (
    <section className={base.wrap}>
      <div className={base.card}>
        <div className={base.cardHead}>
          <div>
            <h2 className={base.cardTitle}>Sesi Vote ({data.votes.length})</h2>
            <p className={base.cardSub}>Untuk menilai apa saja: penampilan, kostum, ide, foto. Dibuka dan ditutup saat acara lewat <Link href={mainWamPath.gameControl("vote")} className={base.noteLink}>Ruang kontrol HP panitia</Link>.</p>
          </div>
          <div className={base.tvActions}>
            <button type="button" className={base.primaryBtn} disabled={busy} onClick={() => setDraft({ ...newDraft(teams), ...fresh })}><Plus size={16} aria-hidden /> Tambah vote</button>
            {data.flexible && <button type="button" className={base.secondaryBtn} disabled={busy} onClick={() => setDraft({ ...newDraft(teams, "penampilan"), ...fresh })}>Tambah vote penampilan</button>}
          </div>
        </div>
        {!data.flexible && <p className={base.subText}>Bobot juri, kriteria, dan vote bergiliran menunggu pembaruan sistem (migrasi 202612260021).</p>}
        {draft && <VoteEditor key={draft.id ?? "baru"} draft={draft} teams={teams} flexible={data.flexible} busy={busy} onChange={setDraft} onSave={() => void save(draft)} onCancel={() => setDraft(null)} />}
      </div>

      {data.votes.length === 0 ? (
        <div className={base.empty}><Vote size={28} aria-hidden /><strong>Belum ada sesi vote</strong><span>Tambah vote, lalu tentukan apa yang dinilai dan siapa yang menilai.</span></div>
      ) : (
        <div className={base.tableWrap}>
          <table className={base.table}>
            <thead><tr><th>Sesi vote</th><th>Cara menilai</th><th>Status</th><th className={base.num}>Pemilih</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.votes.map(v => (
                <tr key={v.id}>
                  <td>
                    <div className={base.bold}>{v.title}</div>
                    <div className={base.subText}>{v.options.map(option => option.label).join(", ") || "Belum ada pilihan"}</div>
                  </td>
                  <td>
                    <div>{settingsText(v.settings)}</div>
                    {!v.settings.turns && <div className={base.subText}>Ditutup sendiri sesudah {v.durationMin} menit</div>}
                  </td>
                  <td><span className={v.status === "dibuka" ? base.pillOk : base.pillNeutral}>{STATUS_LABELS[v.status] ?? v.status}</span></td>
                  <td className={base.num}>{v.voters}</td>
                  <td>
                    <div className={base.actionRow}>
                      <button type="button" className={base.secondaryBtn} disabled={busy} onClick={() => setDraft({ ...editDraft(v), status: v.status, voters: v.voters })}><Pencil size={14} aria-hidden /> Ubah</button>
                      <button type="button" className={base.secondaryBtn} disabled={busy} aria-label={`Salin ${v.title}`} onClick={() => setDraft({ ...copyDraft(v), ...fresh })}><Copy size={14} aria-hidden /> Salin</button>
                      <button type="button" className={base.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus sesi vote ${v.title}?`, "Sesi vote, pilihannya, dan semua suara yang masuk ikut terhapus.", "Hapus sesi vote", { action: "vote_delete", id: v.id }, `Sesi vote "${v.title}" dihapus.`)} aria-label={`Hapus ${v.title}`}><Trash2 size={14} aria-hidden /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function VoteEditor({ draft, teams, flexible, busy, onChange, onSave, onCancel }: {
  draft: Draft; teams: string[]; flexible: boolean; busy: boolean; onChange: (next: Draft) => void; onSave: () => void; onCancel: () => void;
}) {
  const { options, settings } = draft;
  const set = (over: Partial<Draft>) => onChange({ ...draft, ...over });
  const setSettings = (over: Partial<VoteSettings>) => set({ settings: { ...settings, ...over } });
  const filled = filledOptions(options);
  const missing = missingTeams(options, teams);
  const problem = draftProblem(draft);
  const move = (from: number, to: number) => set({ options: moveItem(options, from, to) });

  return (
    <div className={base.editPanel}>
      <h3 className={base.cardTitle}>{draft.id ? "Ubah vote" : "Vote baru"}</h3>
      <div className={base.formGrid}>
        <label className={base.field}>Judul vote
          <input className={base.input} maxLength={80} placeholder="Kostum terbaik" value={draft.title} onChange={e => set({ title: e.target.value })} />
        </label>
        <label className={base.field}>Penjelasan untuk peserta (boleh kosong)
          <input className={base.input} maxLength={200} value={draft.description} onChange={e => set({ description: e.target.value })} />
        </label>
        {draft.id && (
          <label className={base.field}>Status
            <select className={base.select} value={draft.status} onChange={e => set({ status: e.target.value as GameStatus })}>
              {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className={css.group}>
        <h4 className={css.groupTitle}>Yang dinilai ({filled.length})</h4>
        <ol className={css.rows}>
          {options.map((option, i) => (
            <li key={option.key} className={css.row}>
              <span className={css.num}>{i + 1}</span>
              <input className={base.input} maxLength={60} placeholder="Nama tim, orang, atau karya" aria-label={`Pilihan ${i + 1}`} value={option.label} onPaste={e => { const next = pasteOptions(options, i, e.clipboardData.getData("text")); if (next) { e.preventDefault(); set({ options: next }); } }}
                onChange={e => set({ options: options.map(other => (other.key === option.key ? { ...other, label: e.target.value } : other)) })} />
              <button type="button" className={css.iconBtn} disabled={i === 0} aria-label={`Naikkan ${option.label || `pilihan ${i + 1}`}`} onClick={() => move(i, i - 1)}><ChevronUp size={16} aria-hidden /></button>
              <button type="button" className={css.iconBtn} disabled={i === options.length - 1} aria-label={`Turunkan ${option.label || `pilihan ${i + 1}`}`} onClick={() => move(i, i + 1)}><ChevronDown size={16} aria-hidden /></button>
              <button type="button" className={base.dangerBtn} aria-label={`Hapus pilihan ${option.label || i + 1}`} onClick={() => set({ options: options.filter(other => other.key !== option.key) })}><Trash2 size={14} aria-hidden /></button>
            </li>
          ))}
        </ol>
        <div className={css.foot}>
          <button type="button" className={base.secondaryBtn} disabled={options.length >= VOTE_OPTIONS_MAX} onClick={() => set({ options: [...options, { key: newKey(), label: "" }] })}><Plus size={14} aria-hidden /> Tambah pilihan</button>
          {missing.length > 0 && (
            <button type="button" className={base.secondaryBtn} onClick={() => set({ options: [...filled, ...asOptions(missing)] })}>{missing.length === teams.length ? "Isi dengan semua tim" : "Lengkapi tim yang belum ada"}</button>
          )}
          {options.length > 0 && <button type="button" className={base.secondaryBtn} onClick={() => set({ options: asOptions(["", ""]) })}>Kosongkan</button>}
        </div>
        <p className={base.subText}>{settings.coe ? "" : "Pilihan bernama sama dengan tim otomatis tidak bisa dinilai anggotanya sendiri. "}Daftar yang ditempel (dipisah koma atau baris) langsung terbagi.{draft.voters > 0 ? " Menghapus pilihan ikut menghapus suaranya; mengganti nama tidak." : ""}</p>
      </div>

      {flexible && (
          <Choice label="Cara menilai" value={settings.turns ? "giliran" : "sekaligus"} onChange={value => setSettings({ turns: value === "giliran" })} options={[
            { value: "sekaligus", title: "Semua sekaligus", text: "Peserta menilai semua pilihan dalam satu layar, dengan batas waktu." },
            { value: "giliran", title: "Bergiliran", text: "Satu per satu sesudah tampil. Panitia yang memindahkan giliran." },
          ]} />
      )}
      {!settings.turns && (
        <label className={base.field} style={{ maxWidth: 200 }}>Durasi (menit)
          <input type="number" inputMode="numeric" className={base.input} min={1} max={60} value={draft.durationMin} onChange={e => set({ durationMin: Math.round(Number(e.target.value)) || 0 })} />
        </label>
      )}

      {flexible && (
        <>
          <Choice label="Siapa yang menilai" value={judgeMode(settings)} onChange={value => setSettings(JUDGE_SETTINGS[value])} options={[
            { value: "setara", title: "Semua suara setara", text: "Satu orang satu suara, juri BOD dan peserta sama besar." },
            { value: "persen", title: "Atur persen juri dan peserta", text: "Misalnya juri BOD 60% dan peserta 40%." },
            { value: "juri", title: "Juri COE dan BOD saja", text: "Juri menilai semua tim. Peserta tidak ikut menilai dan tidak melihat kriteria atau persennya." },
          ]} />
          {settings.coe && (
            <Choice label="Suara juri" value={settings.bodWeight === null ? "setara" : "persen"} onChange={value => setSettings({ bodWeight: value === "setara" ? null : JURY_BOD_WEIGHT })} options={[
              { value: "setara", title: "Juri setara", text: "Satu juri satu suara, COE dan BOD sama besar." },
              { value: "persen", title: "Persen COE dan BOD", text: "Rata-rata COE dan rata-rata BOD digabung memakai persen yang diisi." },
            ]} />
          )}
          {settings.bodWeight !== null && <SidesFields bodWeight={settings.bodWeight} others={settings.coe ? "Juri COE" : "Peserta"} onChange={bodWeight => setSettings({ bodWeight })} />}

          <div className={css.group}>
            <h4 className={css.groupTitle}>Kriteria</h4>
            <p className={base.subText}>{settings.criteria.list.length ? "Setiap kriteria dinilai 1 sampai 5." : "Tanpa kriteria, setiap pilihan mendapat satu nilai 1 sampai 5."}</p>
            <CriteriaFields list={settings.criteria.list} even={settings.criteria.even}
              canAdd={settings.criteria.list.length < CRITERIA_MAX} newId={newCriterionId}
              onChange={criteria => setSettings({ criteria })} />
          </div>
          <label className={css.choice}>
            <input type="checkbox" checked={settings.standings} onChange={e => setSettings({ standings: e.target.checked })} />
            <span><b>Masuk Klasemen</b><span>Dihitung sesudah vote ditutup, paling banyak {VOTE_POINTS_MAX.toLocaleString("id-ID")} poin per tim.</span></span>
          </label>
          {draft.voters > 0 && !isPlainVote(settings) && <p className={base.subText}>Sudah ada {draft.voters} pemilih. Persen yang diubah langsung dipakai untuk menghitung ulang hasilnya.</p>}
        </>
      )}

      <div className={base.tvActions}>
        <button type="button" className={base.primaryBtn} disabled={busy || !!problem} onClick={onSave}>Simpan vote</button>
        <button type="button" className={base.secondaryBtn} onClick={onCancel}>Batal</button>
        {problem && <span className={base.subText} style={{ alignSelf: "center" }}>{problem}</span>}
      </div>
    </div>
  );
}
