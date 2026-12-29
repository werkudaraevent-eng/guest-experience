"use client";

import { useState } from "react";
import { Lock, LockOpen, Mic, MonitorOff, RefreshCw, StepBack, StepForward, Trophy } from "lucide-react";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import {
  AWARD_SCREEN, nextReveal, parseScene, placeLabel, previousReveal, sceneText, tellsRanking,
  type AwardAction, type AwardAdminData, type AwardScene,
} from "@/lib/main-wam/award-night";
import { TV_TITLES } from "@/lib/main-wam/layar";
import { mainWamAdminApi } from "@/lib/routes";
import { LayarCard } from "../game/LayarCard";
import css from "../game/game-admin.module.css";
import own from "./award-night.module.css";

const NOT_SAVED = "Belum tersimpan. Periksa koneksi lalu coba lagi.";
const NOT_READ = "Belum bisa dimuat. Periksa koneksi lalu coba lagi.";
const points = (value: number) => value.toLocaleString("id-ID");
const time = (iso: string) => `${new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} WIB`;

/** What is still open and would not be in the locked scores. */
function openWork(data: AwardAdminData): string[] {
  if (!data.waiting) return ["Antrean foto belum bisa dibaca. Periksa sendiri sebelum mengunci."];
  const { misi, bingo, wahana } = data.waiting;
  return [
    ...([[misi, "foto misi"], [bingo, "foto BNS Bingo Thriller"], [wahana, "foto Jatim Park Time Bank Race"]] as const).flatMap(([count, what]) => (count ? [`${count} ${what} menunggu keputusan.`] : [])),
    ...(data.karaokeOpen ? ["Penilaian Karaoke Night masih dibuka."] : []),
  ];
}

/** Dev preview only: the change applied to the page's own copy. */
function applyLocal(data: AwardAdminData, input: AwardAction): AwardAdminData {
  if (input.action === "layar") return { ...data, scene: input.scene };
  if (input.action === "kunci") return { ...data, lockedAt: new Date().toISOString(), lockedBy: "Admin Contoh" };
  return { ...data, lockedAt: null, lockedBy: null, rows: data.rows.map(({ now, ...row }) => ({ ...row, total: now ?? row.total })), scene: tellsRanking(parseScene(data.scene)) ? "kosong" : data.scene };
}

/** Admin → Moderasi & Acara → Klasemen & Award Night: lock the scores, then run the big screen. */
export function AwardNight({ initial, preview = false }: { initial: AwardAdminData | null; preview?: boolean }) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  /** Said in the card that was pressed: the screen's controls are far below the lock. */
  const [said, setSaid] = useState<{ at: "skor" | "layar"; text: string; error: boolean } | null>(null);
  const [confirm, dialog] = useConfirm();

  async function send(input: AwardAction | null) {
    const at = input?.action === "layar" ? "layar" : "skor";
    const fail = (text: string) => setSaid({ at, text, error: true });
    setSaid(null);
    if (preview) { if (input) setData(current => current && applyLocal(current, input)); return; }
    setBusy(true);
    try {
      const response = await fetch(mainWamAdminApi.award, input
        ? { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }
        : { credentials: "same-origin", cache: "no-store" });
      const body = await response.json().catch(() => null) as { ok?: boolean; data?: AwardAdminData; message?: string } | null;
      if (!response.ok || !body?.ok || !body.data) { fail(body?.message ?? (input ? NOT_SAVED : NOT_READ)); return; }
      setData(body.data);
      if (input && body.message) setSaid({ at, text: body.message, error: false });
    } catch { fail(input ? NOT_SAVED : NOT_READ); } finally { setBusy(false); }
  }

  if (!data) {
    return (
      <div className={css.card}>
        <h2 className={css.cardTitle}>Skor dan layar Awarding Night</h2>
        <p className={css.cardSub} role="alert">{said?.text ?? NOT_READ}</p>
        <div className={css.tvActions}><button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => void send(null)}><RefreshCw size={16} aria-hidden /> Coba lagi</button></div>
      </div>
    );
  }

  const feedback = (at: "skor" | "layar") => said?.at === at && <div className={said.error ? css.errorNote : css.statusNote} role={said.error ? "alert" : "status"}>{said.text}</div>;
  const locked = data.lockedAt !== null;
  const open = openWork(data);
  const scene = parseScene(data.scene);
  const show = (next: AwardScene) => void send({ action: "layar", scene: sceneText(next) });
  const changed = data.rows.some(row => row.now !== undefined);

  const lock = async () => {
    const ok = await confirm({
      title: "Kunci skor sekarang?",
      body: <>{open.length > 0 && <>{open.join(" ")} Yang belum diputuskan tidak ikut dihitung. </>}Klasemen berhenti di angka saat ini. Peserta tetap bisa mengirim misi dan foto, tetapi peringkat tidak berubah lagi.</>,
      confirmLabel: "Kunci skor",
    });
    if (ok) void send({ action: "kunci" });
  };
  const unlock = async () => {
    const ok = await confirm({
      title: "Buka kunci skor?",
      body: "Klasemen kembali dihitung langsung, jadi urutannya bisa berbeda dari yang sudah diumumkan. Peringkat di layar TV juga ditutup.",
      confirmLabel: "Buka kunci", danger: true,
    });
    if (ok) void send({ action: "buka" });
  };

  return (
    <>
      {!data.migrated && <div className={css.statusNote} role="status">Kunci skor dan layar ini menunggu pembaruan sistem. Hubungi tim CoE.</div>}

      <section className={css.card} aria-label="Kunci skor">
        <div className={css.cardHead}>
          <h2 className={css.cardTitle}>Kunci skor</h2>
          <span className={locked ? css.pillOk : css.pillWarn}>{locked ? "Terkunci" : "Belum dikunci"}</span>
        </div>
        <p className={css.cardSub}>
          {data.lockedAt
            ? `Dikunci ${data.lockedBy ? `${data.lockedBy}, ` : ""}${time(data.lockedAt)}. Klasemen di semua layar memakai angka ini.`
            : "Skor masih berjalan. Kunci sebelum juara diumumkan, supaya misi atau foto yang masuk belakangan tidak mengubah peringkat."}
        </p>
        {!locked && open.length > 0 && <ul className={own.open}>{open.map(item => <li key={item}>{item}</li>)}</ul>}
        {data.rows.length > 0 ? (
          <div className={css.tableWrap}>
            <table className={`${css.table} ${own.scores}`}>
              <thead><tr><th>Peringkat</th><th>Kelompok</th><th className={css.num}>{locked ? "Skor terkunci" : "Skor sekarang"}</th>{changed && <th className={css.num}>Bila dihitung sekarang</th>}</tr></thead>
              <tbody>
                {data.rows.map(row => (
                  <tr key={row.id}>
                    <td>{row.rank}</td><td className={css.bold}>{row.name}</td><td className={css.num}>{points(row.total)}</td>
                    {changed && <td className={css.num}>{points(row.now ?? row.total)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={css.cardSub}>Belum ada kelompok.</p>}
        <div className={css.tvActions}>
          {locked
            ? <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => void unlock()}><LockOpen size={16} aria-hidden /> Buka kunci</button>
            : <button type="button" className={css.primaryBtn} disabled={busy || !data.migrated || !data.rows.length} onClick={() => void lock()}><Lock size={16} aria-hidden /> Kunci skor</button>}
          <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => void send(null)}><RefreshCw size={16} aria-hidden /> Perbarui angka</button>
        </div>
        {feedback("skor")}
      </section>

      {data.path && <LayarCard link={{ game: AWARD_SCREEN, title: TV_TITLES[AWARD_SCREEN], path: data.path }} />}

      <section className={css.card} aria-label="Kendali layar Awarding Night">
        <div className={css.cardHead}>
          <h2 className={css.cardTitle}>Kendali layar Awarding Night</h2>
          <button type="button" className={css.secondaryBtn} disabled={busy || scene.kind === "kosong"} onClick={() => show({ kind: "kosong" })}><MonitorOff size={16} aria-hidden /> Kosongkan layar</button>
        </div>
        <p className={css.cardSub} role="status">Tampil sekarang: <strong>{sceneName(scene, data)}</strong></p>
        {feedback("layar")}
        <Encore data={data} scene={scene} busy={busy} locked={locked} show={show} />
        <Ranking data={data} scene={scene} busy={busy} locked={locked} show={show} />
      </section>
      {dialog}
    </>
  );
}

function sceneName(scene: AwardScene, data: AwardAdminData): string {
  if (scene.kind === "karaoke") return "Top 3 Karaoke Night";
  if (scene.kind === "tampil") return `${data.karaoke.find(row => row.id === scene.groupId)?.name ?? "Kelompok"} di panggung`;
  if (scene.kind === "final") return "Klasemen akhir";
  if (scene.kind === "kosong") return "judul Awarding Night saja";
  const row = data.rows.find(item => item.position === scene.position);
  return row ? `${placeLabel(row.rank)}, ${row.name}` : "Klasemen";
}

type Part = { data: AwardAdminData; scene: AwardScene; busy: boolean; locked: boolean; show: (scene: AwardScene) => void };

/** The three that perform again: known here since Karaoke Night was scored, so they can prepare. */
function Encore({ data, scene, busy, locked, show }: Part) {
  const { done, total } = data.karaokeScored;
  return (
    <div className={own.part}>
      <h3 className={own.partTitle}><Mic size={16} aria-hidden /> Top 3 Karaoke tampil lagi</h3>
      {data.karaoke.length === 0 ? <p className={css.cardSub}>Belum ada nilai Karaoke Night. Tiga kelompok terbaik muncul di sini sesudah dinilai.</p> : (
        <>
          <p className={css.cardSub}>{locked ? "Tiga kelompok ini ikut terkunci bersama skor. " : done < total ? `Baru ${done} dari ${total} kelompok selesai tampil, jadi daftar ini masih bisa berubah. ` : ""}Urutan juara dan nilainya hanya terlihat di sini. Di layar TV, ketiganya tampil tanpa peringkat.</p>
          {data.karaokeTie && <p className={own.warn}>Nilai peringkat 3 dan 4 sama. Yang nomor kelompoknya lebih kecil dipilih; putuskan dengan juri bila perlu.</p>}
          <ul className={own.list}>
            {data.karaoke.map(row => {
              const on = scene.kind === "tampil" && scene.groupId === row.id;
              return (
                <li key={row.id}>
                  <span><strong>{row.name}</strong> {points(row.points)} poin</span>
                  <button type="button" className={css.secondaryBtn} disabled={busy || !data.migrated || on} aria-label={`Tampilkan ${row.name} di panggung`} onClick={() => show({ kind: "tampil", groupId: row.id })}>{on ? "Sedang tampil" : "Di panggung"}</button>
                </li>
              );
            })}
          </ul>
          <div className={css.tvActions}>
            <button type="button" className={css.primaryBtn} disabled={busy || !data.migrated || scene.kind === "karaoke"} onClick={() => show({ kind: "karaoke" })}>Tampilkan Top {data.karaoke.length}</button>
          </div>
        </>
      )}
    </div>
  );
}

function Ranking({ data, scene, busy, locked, show }: Part) {
  const next = nextReveal(scene, data.rows.length), back = previousReveal(scene, data.rows.length);
  const label = (step: AwardScene) => (step.kind === "peringkat" ? placeLabel(data.rows.find(row => row.position === step.position)?.rank ?? step.position) : "klasemen akhir");
  return (
    <div className={own.part}>
      <h3 className={own.partTitle}><Trophy size={16} aria-hidden /> Peringkat kelompok</h3>
      <p className={css.cardSub}>{locked ? "Dibuka satu per satu dari peringkat terakhir. Peringkat di HP peserta tetap diatur sendiri lewat Monitoring di aplikasi." : "Kunci skor dulu, baru peringkat bisa ditampilkan."}</p>
      {locked && (
        <div className={css.tvActions}>
          {next ? <button type="button" className={css.primaryBtn} disabled={busy} onClick={() => show(next)}><StepForward size={16} aria-hidden /> Buka {label(next)}</button> : <span className={css.pillOk}>Semua sudah dibuka</span>}
          {back && <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => show(back)}><StepBack size={16} aria-hidden /> Mundur satu langkah</button>}
        </div>
      )}
    </div>
  );
}
