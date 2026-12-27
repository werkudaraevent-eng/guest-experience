"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ClipboardList, Eye, EyeOff, ImageOff, MessageSquareOff, Plus, Trash2 } from "lucide-react";
import {
  EVENT_DAYS, REVEAL_STAGES,
  type AdminComment, type EventDay, type InternTask, type OperasiData, type OperasiRequest, type SpillState,
} from "@/lib/main-wam/admin/operasi";
import type { ModerationCard } from "@/lib/main-wam/panitia/moderation";
import { spillSession, spillTexts } from "@/lib/main-wam/spill";
import { SAMPLE_INTERN_TASKS, SAMPLE_MODERATION_POSTS } from "@/lib/main-wam/admin/sample-admin-v2";
import { mainWamAdminApi, mainWamAdminPath } from "@/lib/routes";
import css from "../game/game-admin.module.css";

type Tab = "momen" | "spill" | "acara" | "intern";

const NOT_SAVED = "Belum tersimpan. Periksa koneksi lalu coba lagi.";
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

/** Dev preview only: two invented sessions, as participants read them with the spill closed or open. */
const SAMPLE_SPILL = [
  { id: "bebas", title: "Waktu Bebas dan Theme Park", description: "Contoh keterangan lengkap waktu bebas.", startsAt: "2027-01-06T02:30:00Z" },
  { id: "karya", title: "Gelar Karya", description: "Contoh keterangan lengkap Gelar Karya.", startsAt: "2027-01-06T07:00:00Z" },
];
const sampleSpill = (closed: boolean): SpillState => ({
  closed, sessions: SAMPLE_SPILL.map(session => spillSession(session, closed ? { texts: spillTexts(SAMPLE_SPILL) } : undefined)),
});

/** Dev preview only: the sample posts and tasks in the page's own shape. */
function sampleData(): OperasiData {
  const now = new Date().toISOString();
  const photos: ModerationCard[] = SAMPLE_MODERATION_POSTS.filter(post => post.reported || post.hidden).map(post => ({
    id: post.id, owner: post.author, createdAt: now, status: post.hidden ? "disembunyikan" : "ditinjau", reports: post.reported ? 3 : 0,
    reasons: [], notes: [], thumb: post.imageUrl, large: post.imageUrl, hiddenBy: null, hiddenAt: null,
  }));
  const comments: AdminComment[] = SAMPLE_MODERATION_POSTS.flatMap(post => post.comments.map(comment => ({
    id: comment.id, photoId: post.id, author: comment.author, body: comment.body, createdAt: now,
    status: comment.hidden ? "disembunyikan" as const : "tampil" as const, reports: 1, hiddenReason: "",
  })));
  const names = [...new Set(SAMPLE_INTERN_TASKS.map(task => task.assignee))];
  const interns = names.map((name, index) => ({ id: `intern-${index}`, name }));
  const tasks: InternTask[] = SAMPLE_INTERN_TASKS.map(task => ({
    id: task.id, title: task.title, day: (Number(task.dayLabel.replace(/\D/g, "")) || 1) as EventDay, startsAt: now,
    assigneeId: interns.find(person => person.name === task.assignee)?.id ?? null, assignee: task.assignee, done: task.done,
  }));
  return {
    photos: { reported: photos.filter(photo => photo.status !== "disembunyikan"), hidden: photos.filter(photo => photo.status === "disembunyikan") },
    comments, acara: { klasemenTampil: false, wrappedOpen: false, revealStage: 0, spill: sampleSpill(true) }, interns, tasks,
    migrated: true,
  };
}

/** Dev preview only: the change applied to the page's own copy (nothing is sent). */
function applyLocal(data: OperasiData, input: OperasiRequest): OperasiData {
  switch (input.section) {
    case "photo": {
      const all = [...data.photos.reported, ...data.photos.hidden];
      const next = input.action === "hapus" ? all.filter(photo => photo.id !== input.photoId)
        : all.map(photo => (photo.id === input.photoId ? { ...photo, status: input.action === "sembunyikan" ? "disembunyikan" as const : "tampil" as const } : photo));
      return { ...data, photos: { reported: next.filter(photo => photo.status === "ditinjau"), hidden: next.filter(photo => photo.status === "disembunyikan") } };
    }
    case "comment":
      return { ...data, comments: data.comments.map(comment => (comment.id === input.commentId ? { ...comment, status: input.hidden ? "disembunyikan" : "tampil" } : comment)) };
    case "acara":
      return {
        ...data,
        acara: {
          klasemenTampil: input.klasemenTampil ?? data.acara.klasemenTampil,
          wrappedOpen: input.wrappedOpen ?? data.acara.wrappedOpen,
          revealStage: input.revealStage ?? data.acara.revealStage,
          spill: input.spillClosed === undefined ? data.acara.spill : sampleSpill(input.spillClosed),
        },
      };
    case "task_add":
      return {
        ...data,
        tasks: [...data.tasks, {
          id: `baru-${Date.now()}`, title: input.title, day: input.day, startsAt: new Date().toISOString(), assigneeId: input.assigneeId,
          assignee: data.interns.find(person => person.id === input.assigneeId)?.name ?? null, done: false,
        }],
      };
    case "task_done":
      return { ...data, tasks: data.tasks.map(task => (task.id === input.id ? { ...task, done: input.done } : task)) };
    case "task_delete":
      return { ...data, tasks: data.tasks.filter(task => task.id !== input.id) };
  }
}

function Empty({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <div className={css.empty}>
      {icon}
      <strong>{title}</strong>
      <span>{body}</span>
    </div>
  );
}

function PhotoRow({ photo, busy, onDecide }: { photo: ModerationCard; busy: boolean; onDecide: (action: "sembunyikan" | "tampilkan" | "hapus") => void }) {
  const hidden = photo.status === "disembunyikan";
  return (
    <div className={css.card}>
      <div className={css.cardHead}>
        <div className={css.thumbCell}>
          {photo.thumb
            // eslint-disable-next-line @next/next/no-img-element -- short-lived private storage address
            ? <img src={photo.thumb} alt={`Foto dari ${photo.owner}`} className={css.thumb} width={48} height={48} />
            : <span className={css.thumbEmpty} aria-hidden><ImageOff size={18} /></span>}
          <div>
            <div className={css.actionRow}>
              <span className={css.bold}>{photo.owner}</span>
              {photo.reports > 0 && <span className={css.pillWarn}>{photo.reports} laporan</span>}
              {hidden && <span className={css.pillWarn}>Disembunyikan</span>}
            </div>
            {photo.reasons.length > 0 && <div className={css.cardSub}>{photo.reasons.join(", ")}</div>}
            {photo.notes.map(note => <div key={note} className={css.subText}>&ldquo;{note}&rdquo;</div>)}
            {hidden && photo.hiddenReason && <div className={css.subText}>Alasan: {photo.hiddenReason}</div>}
            <div className={css.subText}>{hidden && photo.hiddenBy ? `Disembunyikan ${photo.hiddenBy}, ${time(photo.hiddenAt)}` : `Diunggah ${time(photo.createdAt)}`}</div>
          </div>
        </div>
        <div className={css.actionRow}>
          <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => onDecide(hidden ? "tampilkan" : "sembunyikan")}>
            {hidden ? <Eye size={14} aria-hidden /> : <EyeOff size={14} aria-hidden />}
            {hidden ? "Tampilkan lagi" : "Sembunyikan"}
          </button>
          {hidden && (
            <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => onDecide("hapus")} aria-label={`Hapus foto dari ${photo.owner}`}>
              <Trash2 size={14} aria-hidden /> Hapus
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The switch before and after the spill, with what participants read right now. Opening asks once more: a text that was read cannot be taken back. */
function SpillCard({ spill, busy, onSwitch }: { spill: SpillState; busy: boolean; onSwitch: (closed: boolean) => void }) {
  const [confirming, setConfirming] = useState(false);
  const none = !spill.sessions.length;
  return (
    <div className={css.card}>
      <div className={css.cardHead}>
        <h2 className={css.cardTitle}>Spill Gelar Karya</h2>
        <span className={spill.closed ? css.pillWarn : css.pillOk}>{spill.closed ? "Masih rahasia" : "Terbuka"}</span>
      </div>
      <p className={css.cardSub}>
        {spill.closed
          ? "Peserta hanya melihat keterangan singkat di Agenda. Buka sesudah spill di malam sebelumnya."
          : "Peserta melihat keterangan lengkap di Agenda dan Panduan. Rahasiakan bila spill belum dilakukan."}
      </p>
      {none && !spill.closed ? <p className={css.cardSub}>Sesi Gelar Karya tidak ada di Rundown.</p> : (
        <div>
          <p className={css.cardSub}>Yang dibaca peserta sekarang:</p>
          <ul className={css.spillList}>
            {spill.sessions.map(session => <li key={session.id}><strong>{session.title}</strong><span>{session.description || "Tanpa keterangan"}</span></li>)}
          </ul>
        </div>
      )}
      {confirming && spill.closed && <div className={css.statusNote} role="alert">Semua peserta langsung bisa membaca keterangan lengkapnya. Buka sekarang?</div>}
      <div className={css.spillActions}>
        {spill.closed ? (
          <>
            <button type="button" className={css.primaryBtn} disabled={busy}
              onClick={() => { if (!confirming) { setConfirming(true); return; } setConfirming(false); onSwitch(false); }}>
              <Eye size={15} aria-hidden /> {confirming ? "Ya, buka sekarang" : "Buka untuk peserta"}
            </button>
            {confirming && <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setConfirming(false)}>Batal</button>}
          </>
        ) : (
          <button type="button" className={css.primaryBtn} disabled={busy || none} onClick={() => onSwitch(true)}><EyeOff size={15} aria-hidden /> Rahasiakan dulu</button>
        )}
      </div>
    </div>
  );
}

export function OperasiAdmin({ preview = false, initial }: { preview?: boolean; initial?: OperasiData | null }) {
  const [tab, setTab] = useState<Tab>("momen");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<OperasiData | null>(() => (preview ? sampleData() : initial ?? null));

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");
  const [newTaskDay, setNewTaskDay] = useState<EventDay>(1);

  async function persist(input: OperasiRequest, message: string): Promise<boolean> {
    setNotice(""); setError("");
    if (preview) {
      setData(current => (current ? applyLocal(current, input) : current));
      setNotice(`${message} Pratinjau saja, tidak disimpan.`);
      return true;
    }
    setBusy(true);
    try {
      const response = await fetch(mainWamAdminApi.operations, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await response.json().catch(() => null) as { ok?: boolean; data?: OperasiData; message?: string } | null;
      if (!response.ok || !body?.ok || !body.data) { setError(body?.message ?? NOT_SAVED); return false; }
      setData(body.data);
      setNotice(message);
      return true;
    } catch {
      setError(NOT_SAVED);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addTask() {
    const title = newTaskTitle.trim();
    if (!title) return;
    const saved = await persist({ section: "task_add", title, assigneeId: newTaskAssignee || null, day: newTaskDay }, `Tugas "${title}" ditambahkan.`);
    if (saved) setNewTaskTitle("");
  }

  const tabButton = (key: Tab, label: string) => (
    <button type="button" role="tab" aria-selected={tab === key} className={`${css.tab} ${tab === key ? css.tabActive : ""}`}
      onClick={() => { setTab(key); setNotice(""); setError(""); }}>{label}</button>
  );

  if (!data) {
    return <div className={css.errorNote} role="alert">Data Moderasi &amp; Acara belum bisa dimuat. Muat ulang halaman, atau hubungi tim CoE bila tetap gagal.</div>;
  }

  const photos = [...data.photos.reported, ...data.photos.hidden];

  return (
    <div className={css.wrap}>
      <div className={css.tabs} role="tablist" aria-label="Moderasi dan operasional">
        {tabButton("momen", "Momen & Komentar")}
        {tabButton("spill", "Spill Gelar Karya")}
        {tabButton("acara", "Klasemen & Award Night")}
        {tabButton("intern", "Navigator WAM")}
      </div>

      {!data.migrated && <div className={css.statusNote} role="status">Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.</div>}
      {notice && <div className={css.statusNote} role="status">{notice}</div>}
      {error && <div className={css.errorNote} role="alert">{error}</div>}

      {tab === "momen" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Foto yang dilaporkan dan disembunyikan</h2>
            <p className={css.cardSub}>Foto dengan tiga laporan otomatis disembunyikan sampai diputuskan. Keputusan Anda tercatat atas nama akun WAM Anda, dan pengunggah diberi tahu.</p>
          </div>
          {photos.length === 0
            ? <Empty icon={<ImageOff size={26} aria-hidden />} title="Belum ada foto yang perlu ditinjau" body="Foto yang dilaporkan peserta muncul di sini." />
            : photos.map(photo => (
              <PhotoRow key={photo.id} photo={photo} busy={busy} onDecide={action => void persist(
                { section: "photo", photoId: photo.id, action, from: photo.status },
                action === "hapus" ? `Foto dari ${photo.owner} dihapus.` : action === "sembunyikan" ? `Foto dari ${photo.owner} disembunyikan.` : `Foto dari ${photo.owner} tampil lagi.`,
              )} />
            ))}

          <div className={css.card}>
            <h2 className={css.cardTitle}>Komentar yang dilaporkan dan disembunyikan</h2>
            {data.comments.length === 0
              ? <Empty icon={<MessageSquareOff size={26} aria-hidden />} title="Belum ada komentar yang perlu ditinjau" body="Komentar yang dilaporkan atau disembunyikan muncul di sini." />
              : (
                <div className={css.tableWrap}>
                  <table className={css.table}>
                    <thead>
                      <tr><th>Komentar</th><th>Status</th><th>Aksi</th></tr>
                    </thead>
                    <tbody>
                      {data.comments.map(comment => {
                        const hidden = comment.status === "disembunyikan";
                        return (
                          <tr key={comment.id}>
                            <td>
                              <span className={css.bold}>{comment.author}</span> · <span className={css.subText}>{time(comment.createdAt)}</span>
                              <div>{comment.body}</div>
                              {comment.reports > 0 && <div className={css.subText}>{comment.reports} laporan</div>}
                            </td>
                            <td><span className={hidden ? css.pillWarn : css.pillOk}>{hidden ? "Disembunyikan" : "Tampil"}</span></td>
                            <td>
                              <button type="button" className={css.secondaryBtn} disabled={busy}
                                onClick={() => void persist({ section: "comment", commentId: comment.id, hidden: !hidden }, hidden ? `Komentar ${comment.author} tampil lagi.` : `Komentar ${comment.author} disembunyikan.`)}>
                                {hidden ? "Tampilkan" : "Sembunyikan"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
          </div>
        </section>
      )}

      {tab === "spill" && (
        <section className={css.wrap}>
          <SpillCard spill={data.acara.spill} busy={busy}
            onSwitch={closed => void persist({ section: "acara", spillClosed: closed }, closed ? "Gelar Karya dirahasiakan dari peserta." : "Gelar Karya terbuka untuk peserta.")} />
        </section>
      )}

      {tab === "acara" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Klasemen dan WAM Wrapped</h2>
            <label className={css.checkRow}>
              <input type="checkbox" checked={data.acara.klasemenTampil} disabled={busy}
                onChange={event => void persist({ section: "acara", klasemenTampil: event.target.checked }, event.target.checked ? "Klasemen tampil di Beranda peserta." : "Klasemen disembunyikan dari Beranda peserta.")} />
              Tampilkan klasemen di Beranda peserta
            </label>
            <label className={css.checkRow}>
              <input type="checkbox" checked={data.acara.wrappedOpen} disabled={busy}
                onChange={event => void persist({ section: "acara", wrappedOpen: event.target.checked }, event.target.checked ? "WAM Wrapped dibuka untuk semua peserta." : "WAM Wrapped dikunci lagi.")} />
              Buka WAM Wrapped untuk semua peserta (terkunci sampai acara selesai)
            </label>
          </div>

          <div className={css.card}>
            <h2 className={css.cardTitle}>Layar besar Award Night</h2>
            <p className={css.cardSub}>Pilih tahap yang tampil di layar besar. Jalankan berurutan dari Tahap 1.</p>
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead>
                  <tr><th>Tahap</th><th>Status</th><th>Aksi</th></tr>
                </thead>
                <tbody>
                  {REVEAL_STAGES.map((label, index) => {
                    const stage = index + 1;
                    const active = data.acara.revealStage === stage;
                    return (
                      <tr key={label}>
                        <td className={css.bold}>Tahap {stage} · {label}</td>
                        <td><span className={active ? css.pillOk : css.pillNeutral}>{active ? "Tampil" : data.acara.revealStage > stage ? "Sudah lewat" : "Siaga"}</span></td>
                        <td>
                          <button type="button" className={css.secondaryBtn} disabled={busy || active}
                            onClick={() => void persist({ section: "acara", revealStage: stage }, `Tahap ${stage} tampil di layar besar.`)}>
                            Tampilkan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {data.acara.revealStage > 0 && (
              <div className={css.actionRow}>
                <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => void persist({ section: "acara", revealStage: 0 }, "Layar besar kembali kosong.")}>Kosongkan layar</button>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "intern" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Tugas Navigator WAM</h2>
            <div className={css.formGrid}>
              <label className={css.field}>
                Tugas baru
                <input className={css.input} value={newTaskTitle} maxLength={160} onChange={event => setNewTaskTitle(event.target.value)} placeholder="Contoh: Cek baterai mic panggung" />
              </label>
              <label className={css.field}>
                Penanggung jawab
                <select className={css.input} value={newTaskAssignee} onChange={event => setNewTaskAssignee(event.target.value)}>
                  <option value="">Belum ditentukan</option>
                  {data.interns.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              </label>
              <label className={css.field}>
                Hari
                <select className={css.input} value={newTaskDay} onChange={event => setNewTaskDay(Number(event.target.value) as EventDay)}>
                  {EVENT_DAYS.map(day => <option key={day} value={day}>Hari {day}</option>)}
                </select>
              </label>
            </div>
            <div>
              <button type="button" className={css.primaryBtn} disabled={busy || !newTaskTitle.trim()} onClick={() => void addTask()}>
                <Plus size={15} aria-hidden /> Tambah tugas
              </button>
            </div>
            {data.tasks.length === 0
              ? <Empty icon={<ClipboardList size={26} aria-hidden />} title="Belum ada tugas intern" body="Tugas yang ditambahkan di atas muncul di sini, urut per hari." />
              : (
                <div className={css.tableWrap}>
                  <table className={css.table}>
                    <thead>
                      <tr><th>Selesai</th><th>Tugas</th><th>Penanggung jawab</th><th>Hari</th><th>Hapus</th></tr>
                    </thead>
                    <tbody>
                      {data.tasks.map(task => (
                        <tr key={task.id}>
                          <td>
                            <input type="checkbox" aria-label={`Tandai selesai: ${task.title}`} checked={task.done} disabled={busy}
                              onChange={event => void persist({ section: "task_done", id: task.id, done: event.target.checked }, event.target.checked ? `"${task.title}" selesai.` : `"${task.title}" belum selesai.`)} />
                          </td>
                          <td className={css.bold} style={{ textDecoration: task.done ? "line-through" : "none" }}>{task.title}</td>
                          <td>{task.assignee ?? "Belum ditentukan"}</td>
                          <td><span className={css.pillNeutral}>Hari {task.day}</span></td>
                          <td>
                            <button type="button" className={css.dangerBtn} aria-label={`Hapus tugas: ${task.title}`} disabled={busy}
                              onClick={() => void persist({ section: "task_delete", id: task.id }, `Tugas "${task.title}" dihapus.`)}>
                              <Trash2 size={14} aria-hidden />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </div>

          <p className={css.cardSub}>
            Jejak karbon acara ada di menu sendiri: <Link href={mainWamAdminPath.carbon} className={css.noteLink}>buka Jejak karbon</Link>.
          </p>
        </section>
      )}
    </div>
  );
}
