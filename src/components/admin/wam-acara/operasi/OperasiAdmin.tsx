"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import {
  SAMPLE_CARBON_SUMMARY,
  SAMPLE_INTERN_TASKS,
  SAMPLE_MODERATION_POSTS,
  type InternTaskRow,
  type ModerationPost,
} from "@/lib/main-wam/admin/sample-admin-v2";
import { mainWamAdminApi } from "@/lib/routes";
import css from "../game/game-admin.module.css";

type Tab = "momen" | "acara" | "intern";

const STAGES = [
  "Tahap 1 · Pengantar & rekap foto",
  "Tahap 2 · Pengumuman juara favorit",
  "Tahap 3 · Podium klasemen 6 sampai 1",
  "Tahap 4 · Grand Reveal skor final",
];

export function OperasiAdmin({ preview = false }: { preview?: boolean }) {
  const [tab, setTab] = useState<Tab>("momen");
  const [notice, setNotice] = useState("");

  // Momen & komentar moderation state
  const [posts, setPosts] = useState<ModerationPost[]>(SAMPLE_MODERATION_POSTS);

  // Award Night / Ranking / Wrapped state
  const [showRanking, setShowRanking] = useState(false);
  const [awardStage, setAwardStage] = useState(0);
  const [wrappedOpen, setWrappedOpen] = useState(false);

  // Kru Intern tasks state
  const [tasks, setTasks] = useState<InternTaskRow[]>(SAMPLE_INTERN_TASKS);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState("Hana");
  const [newTaskDay, setNewTaskDay] = useState("Hari 1");

  async function persist(section: string, payload: unknown, message: string) {
    setNotice(message);
    if (preview) return;
    try {
      await fetch(mainWamAdminApi.operations, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, data: payload }),
      });
    } catch {
      // Tetap simpan di state lokal bila endpoint belum dimigrasi.
    }
  }

  function addTask() {
    if (!newTaskTitle.trim()) return;
    const task: InternTaskRow = {
      id: `it-${Date.now()}`,
      title: newTaskTitle.trim(),
      assignee: newTaskAssignee.trim() || "Kru Intern",
      dayLabel: newTaskDay,
      done: false,
    };
    const next = [...tasks, task];
    setTasks(next);
    setNewTaskTitle("");
    void persist("intern_tasks", next, `Tugas "${task.title}" ditambahkan.`);
  }

  return (
    <div className={css.wrap}>
      <div className={css.tabs} role="tablist" aria-label="Moderasi dan operasional">
        <button type="button" role="tab" aria-selected={tab === "momen"} className={`${css.tab} ${tab === "momen" ? css.tabActive : ""}`} onClick={() => { setTab("momen"); setNotice(""); }}>Momen &amp; Komentar</button>
        <button type="button" role="tab" aria-selected={tab === "acara"} className={`${css.tab} ${tab === "acara" ? css.tabActive : ""}`} onClick={() => { setTab("acara"); setNotice(""); }}>Klasemen &amp; Award Night</button>
        <button type="button" role="tab" aria-selected={tab === "intern"} className={`${css.tab} ${tab === "intern" ? css.tabActive : ""}`} onClick={() => { setTab("intern"); setNotice(""); }}>Kru Intern &amp; Karbon</button>
      </div>

      {notice && <div className={css.statusNote} role="status">{notice}</div>}

      {tab === "momen" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Moderasi Posting Momen &amp; Komentar</h2>
            <p className={css.cardSub}>Pantau foto, kartu teks, caption (maks. 200 karakter), dan komentar dari Timeline maupun Instan.</p>
          </div>
          {posts.map(post => (
            <div key={post.id} className={css.card}>
              <div className={css.cardHead}>
                <div className={css.thumbCell}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- static demo preview */}
                  <img src={post.imageUrl} alt={post.author} className={css.thumb} />
                  <div>
                    <div className={css.actionRow}>
                      <span className={css.bold}>{post.author}</span>
                      <span className={css.pillNeutral}>{post.kind}</span>
                      {post.reported && <span className={css.pillWarn}>Dilaporkan</span>}
                      {post.hidden && <span className={css.pillWarn}>Disembunyikan</span>}
                    </div>
                    <div className={css.cardSub}>{post.caption}</div>
                    <div className={css.subText}>{post.time}</div>
                  </div>
                </div>
                <button
                  type="button"
                  className={css.secondaryBtn}
                  onClick={() => {
                    const next = posts.map(p => (p.id === post.id ? { ...p, hidden: !p.hidden } : p));
                    setPosts(next);
                    void persist("moderation", { postId: post.id, hidden: !post.hidden }, post.hidden ? `Posting ${post.author} ditampilkan lagi.` : `Posting ${post.author} disembunyikan.`);
                  }}
                >
                  {post.hidden ? <Eye size={14} aria-hidden /> : <EyeOff size={14} aria-hidden />}
                  {post.hidden ? "Tampilkan" : "Sembunyikan"}
                </button>
              </div>
              {post.comments.length > 0 && (
                <div className={css.tableWrap}>
                  <table className={css.table}>
                    <thead>
                      <tr>
                        <th>Komentar</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {post.comments.map(c => (
                        <tr key={c.id}>
                          <td>
                            <span className={css.bold}>{c.author}</span> · <span className={css.subText}>{c.time}</span>
                            <div>{c.body}</div>
                          </td>
                          <td><span className={c.hidden ? css.pillWarn : css.pillOk}>{c.hidden ? "Disembunyikan" : "Tampil"}</span></td>
                          <td>
                            <button
                              type="button"
                              className={css.secondaryBtn}
                              onClick={() => {
                                const next = posts.map(p => p.id !== post.id ? p : { ...p, comments: p.comments.map(cm => (cm.id === c.id ? { ...cm, hidden: !cm.hidden } : cm)) });
                                setPosts(next);
                                void persist("comment_moderation", { commentId: c.id, hidden: !c.hidden }, c.hidden ? `Komentar ${c.author} ditampilkan.` : `Komentar ${c.author} disembunyikan.`);
                              }}
                            >
                              {c.hidden ? "Tampilkan" : "Sembunyikan"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {tab === "acara" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Kontrol Klasemen &amp; WAM Wrapped</h2>
            <label className={css.checkRow}>
              <input
                type="checkbox"
                checked={showRanking}
                onChange={e => {
                  setShowRanking(e.target.checked);
                  void persist("ranking", { showRanking: e.target.checked }, e.target.checked ? "Ranking ditampilkan di dashboard peserta." : "Ranking disembunyikan dari dashboard peserta.");
                }}
              />
              Tampilkan ranking di dashboard peserta
            </label>
            <label className={css.checkRow}>
              <input
                type="checkbox"
                checked={wrappedOpen}
                onChange={e => {
                  setWrappedOpen(e.target.checked);
                  void persist("wrapped", { open: e.target.checked }, e.target.checked ? "WAM Wrapped dibuka untuk semua peserta." : "WAM Wrapped dikunci (tetap rahasia).");
                }}
              />
              Buka WAM Wrapped ke semua peserta (bawaan: rahasia sampai selesai acara)
            </label>
            <p className={css.subText}>Semua peserta otomatis mendapatkan WAM Wrapped saat dibuka; tidak ada sakelar opt-in di Pengaturan peserta.</p>
          </div>

          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Undangan Award Night (Draf)</h2>
                <p className={css.cardSub}>Desain VIP bertema Wastra Couture masih menunggu referensi final dari tim kreatif.</p>
              </div>
              <span className={css.pillWarn}>Draf belum final</span>
            </div>
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead>
                  <tr>
                    <th>Tahap Layar Besar</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {STAGES.map((label, idx) => {
                    const active = awardStage === idx + 1;
                    return (
                      <tr key={label}>
                        <td className={css.bold}>{label}</td>
                        <td><span className={active ? css.pillOk : css.pillNeutral}>{active ? "Tampil" : "Siaga"}</span></td>
                        <td>
                          <button
                            type="button"
                            className={css.secondaryBtn}
                            onClick={() => { setAwardStage(idx + 1); setNotice(`Tahap "${label}" diaktifkan (simulasi).`); }}
                          >
                            Tampilkan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === "intern" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Checklist Tugas Kru Intern</h2>
            <div className={css.formGrid}>
              <label className={css.field}>
                Tugas baru
                <input className={css.input} value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} placeholder="Contoh: Cek baterai mic panggung" />
              </label>
              <label className={css.field}>
                Penanggung jawab
                <input className={css.input} value={newTaskAssignee} onChange={e => setNewTaskAssignee(e.target.value)} />
              </label>
              <label className={css.field}>
                Hari
                <select className={css.select} value={newTaskDay} onChange={e => setNewTaskDay(e.target.value)}>
                  <option value="Hari 1">Hari 1</option>
                  <option value="Hari 2">Hari 2</option>
                  <option value="Hari 3">Hari 3</option>
                </select>
              </label>
            </div>
            <div>
              <button type="button" className={css.primaryBtn} disabled={!newTaskTitle.trim()} onClick={addTask}>
                <Plus size={15} aria-hidden /> Tambah tugas
              </button>
            </div>
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead>
                  <tr>
                    <th>Selesai</th>
                    <th>Tugas</th>
                    <th>PIC</th>
                    <th>Hari</th>
                    <th>Hapus</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map(t => (
                    <tr key={t.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Tandai selesai ${t.title}`}
                          checked={t.done}
                          onChange={e => setTasks(prev => prev.map(item => (item.id === t.id ? { ...item, done: e.target.checked } : item)))}
                        />
                      </td>
                      <td className={css.bold} style={{ textDecoration: t.done ? "line-through" : "none" }}>{t.title}</td>
                      <td>{t.assignee}</td>
                      <td><span className={css.pillNeutral}>{t.dayLabel}</span></td>
                      <td>
                        <button
                          type="button"
                          className={css.dangerBtn}
                          aria-label={`Hapus ${t.title}`}
                          onClick={() => setTasks(prev => prev.filter(item => item.id !== t.id))}
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={css.card}>
            <h2 className={css.cardTitle}>Rekap Jejak Karbon Acara</h2>
            <p className={css.cardSub}>
              Total estimasi: <strong>{SAMPLE_CARBON_SUMMARY.totalKg.toLocaleString("id-ID")} kg CO₂e</strong> ·
              Rata-rata: <strong>{SAMPLE_CARBON_SUMMARY.avgKg} kg/orang</strong> ·
              Pengisian mandiri: <strong>{SAMPLE_CARBON_SUMMARY.filledCount}/{SAMPLE_CARBON_SUMMARY.participants} peserta</strong>
            </p>
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead>
                  <tr>
                    <th>Sumber emisi</th>
                    <th className={css.num}>kg CO₂e</th>
                    <th className={css.num}>Porsi</th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_CARBON_SUMMARY.sources.map(src => (
                    <tr key={src.label}>
                      <td className={css.bold}>{src.label}</td>
                      <td className={css.num}>{src.kg.toLocaleString("id-ID")}</td>
                      <td className={css.num}>{src.pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
