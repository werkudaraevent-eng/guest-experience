"use client";

import Link from "next/link";
import { useState, type ClipboardEvent } from "react";
import { ChevronDown, ChevronUp, Copy, Pencil, Plus, Trash2, Vote } from "lucide-react";
import { splitOptions, VOTE_OPTIONS_MAX, type GameAction, type GameAdminData, type GameStatus, type GameVote } from "@/lib/main-wam/admin/game-data";
import { criteriaProblem, criteriaText, CRITERIA_MAX, DEFAULT_BOD_WEIGHT, sidesText } from "@/lib/main-wam/penilaian";
import { isPlainVote, PLAIN_VOTE, STAGE_VOTE, type VoteSettings } from "@/lib/main-wam/vote";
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
type Option = { key: string; id?: string; label: string };
type Draft = Omit<GameVote, "id" | "options"> & { id?: string; options: Option[] };

let counter = 0;
const newKey = () => `baru-${++counter}`;
const asOptions = (labels: string[]): Option[] => labels.map(label => ({ key: newKey(), label }));
const settingsText = (s: VoteSettings) =>
  [s.turns ? "Bergiliran" : "Sekaligus", sidesText(s.bodWeight), s.criteria.list.length ? criteriaText(s.criteria) : "satu nilai 1 sampai 5"].join(" · ");

export function VoteTab({ data, busy, send, remove }: {
  data: GameAdminData;
  busy: boolean;
  send: (action: GameAction, done: string) => Promise<boolean>;
  remove: (title: string, body: string, confirmLabel: string, action: GameAction, done: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const teams = data.groups.map(group => group.name);
  const start = (settings: VoteSettings) => setDraft({ title: "", description: "", durationMin: 10, status: "belum", voters: 0, options: asOptions(teams.length ? teams : ["", ""]), settings: structuredClone(settings) });

  async function save(value: Draft) {
    const ok = await send({
      action: "vote_save", id: value.id, title: value.title, description: value.description, durationMin: value.durationMin, status: value.status,
      options: value.options.filter(option => option.label.trim()).map(({ id, label }) => ({ ...(id ? { id } : {}), label: label.trim() })), settings: value.settings,
    }, `Vote "${value.title}" disimpan.`);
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
            <button type="button" className={base.primaryBtn} disabled={busy} onClick={() => start(PLAIN_VOTE)}><Plus size={16} aria-hidden /> Tambah vote</button>
            {data.flexible && <button type="button" className={base.secondaryBtn} disabled={busy} onClick={() => start(STAGE_VOTE)}>Tambah vote penampilan</button>}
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
              {data.votes.map(v => {
                const copy = { ...v, settings: structuredClone(v.settings) };
                return (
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
                        <button type="button" className={base.secondaryBtn} disabled={busy} onClick={() => setDraft({ ...copy, options: v.options.map(option => ({ ...option, key: option.id })) })}><Pencil size={14} aria-hidden /> Ubah</button>
                        <button type="button" className={base.secondaryBtn} disabled={busy} aria-label={`Salin ${v.title}`} onClick={() => setDraft({ ...copy, id: undefined, title: `${v.title} (salinan)`.slice(0, 80), status: "belum", voters: 0, options: asOptions(v.options.map(option => option.label)) })}><Copy size={14} aria-hidden /> Salin</button>
                        <button type="button" className={base.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus sesi vote ${v.title}?`, "Sesi vote, pilihannya, dan semua suara yang masuk ikut terhapus.", "Hapus sesi vote", { action: "vote_delete", id: v.id }, `Sesi vote "${v.title}" dihapus.`)} aria-label={`Hapus ${v.title}`}><Trash2 size={14} aria-hidden /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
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
  const filled = options.filter(option => option.label.trim());
  const names = new Set(filled.map(option => option.label.trim().toLowerCase()));
  const missing = teams.filter(name => !names.has(name.toLowerCase()));

  const problem = !draft.title.trim() ? "Isi judul vote."
    : filled.length < 2 ? "Isi minimal dua pilihan."
      : names.size < filled.length ? "Ada pilihan yang namanya sama."
        : !settings.turns && (draft.durationMin < 1 || draft.durationMin > 60) ? "Durasi 1 sampai 60 menit."
          : criteriaProblem(settings.criteria);

  const move = (from: number, to: number) => {
    const next = [...options];
    next.splice(to, 0, ...next.splice(from, 1));
    set({ options: next });
  };
  /** A pasted list ("A, B" or one per line) fills one option each. */
  function paste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const labels = splitOptions(event.clipboardData.getData("text"));
    if (labels.length < 2) return;
    event.preventDefault();
    const [first, ...rest] = labels;
    set({ options: [...options.slice(0, index), { ...options[index], label: first.slice(0, 60) }, ...asOptions(rest.map(label => label.slice(0, 60))), ...options.slice(index + 1)].slice(0, VOTE_OPTIONS_MAX) });
  }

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
              <input className={base.input} maxLength={60} placeholder="Nama tim, orang, atau karya" aria-label={`Pilihan ${i + 1}`} value={option.label} onPaste={e => paste(e, i)}
                onChange={e => set({ options: options.map(other => (other.key === option.key ? { ...other, label: e.target.value } : other)) })} />
              <button type="button" className={css.iconBtn} disabled={i === 0} aria-label={`Naikkan ${option.label || `pilihan ${i + 1}`}`} onClick={() => move(i, i - 1)}><ChevronUp size={16} aria-hidden /></button>
              <button type="button" className={css.iconBtn} disabled={i === options.length - 1} aria-label={`Turunkan ${option.label || `pilihan ${i + 1}`}`} onClick={() => move(i, i + 1)}><ChevronDown size={16} aria-hidden /></button>
              <button type="button" className={base.dangerBtn} aria-label={`Hapus pilihan ${option.label || i + 1}`} onClick={() => set({ options: options.filter(other => other.key !== option.key) })}><Trash2 size={14} aria-hidden /></button>
            </li>
          ))}
        </ol>
        <div className={css.foot}>
          <button type="button" className={base.secondaryBtn} disabled={options.length >= VOTE_OPTIONS_MAX} onClick={() => set({ options: [...options, { key: newKey(), label: "" }] })}><Plus size={14} aria-hidden /> Tambah pilihan</button>
          {missing.length > 0 && filled.length + missing.length <= VOTE_OPTIONS_MAX && (
            <button type="button" className={base.secondaryBtn} onClick={() => set({ options: [...filled, ...asOptions(missing)] })}>{missing.length === teams.length ? "Isi dengan semua tim" : "Lengkapi tim yang belum ada"}</button>
          )}
          {options.length > 0 && <button type="button" className={base.secondaryBtn} onClick={() => set({ options: asOptions(["", ""]) })}>Kosongkan</button>}
        </div>
        <p className={base.subText}>Pilihan bernama sama dengan tim otomatis tidak bisa dinilai anggotanya sendiri. Daftar yang ditempel (dipisah koma atau baris) langsung terbagi.{draft.voters > 0 ? " Menghapus pilihan ikut menghapus suaranya; mengganti nama tidak." : ""}</p>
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
          <Choice label="Siapa yang menilai" value={settings.bodWeight === null ? "setara" : "bobot"} onChange={value => setSettings({ bodWeight: value === "setara" ? null : DEFAULT_BOD_WEIGHT })} options={[
            { value: "setara", title: "Semua suara setara", text: "Satu orang satu suara, juri BOD dan peserta sama besar." },
            { value: "bobot", title: "Atur persen juri dan peserta", text: "Misalnya juri BOD 60% dan peserta 40%." },
          ]} />
          {settings.bodWeight !== null && <SidesFields bodWeight={settings.bodWeight} onChange={bodWeight => setSettings({ bodWeight })} />}

          <div className={css.group}>
            <h4 className={css.groupTitle}>Kriteria</h4>
            <p className={base.subText}>{settings.criteria.list.length ? "Setiap kriteria dinilai 1 sampai 5." : "Tanpa kriteria, setiap pilihan mendapat satu nilai 1 sampai 5."}</p>
            <CriteriaFields list={settings.criteria.list} even={settings.criteria.even}
              canAdd={settings.criteria.list.length < CRITERIA_MAX} newId={() => `k${Math.random().toString(36).slice(2, 10)}`}
              onChange={criteria => setSettings({ criteria })} />
          </div>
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
