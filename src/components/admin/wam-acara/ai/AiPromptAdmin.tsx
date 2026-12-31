"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { ExternalLink, FlaskConical, RotateCcw, Save } from "lucide-react";
import { AI_PROMPT_TASKS, DEFAULT_AI_PROMPTS, type AiPromptConfig, type AiPromptTask } from "@/lib/main-wam/admin/ai-prompts";
import { mainWamAdminApi } from "@/lib/routes";
import css from "../game/game-admin.module.css";

export type AiStatusSummary = {
  ready: boolean;
  activeProvider: string | null;
  activeModel: string | null;
  fallbacks: string[];
};

const DEFAULT_PROMPTS: AiPromptConfig[] = AI_PROMPT_TASKS.map(key => DEFAULT_AI_PROMPTS[key]);

/** Tasks that read a status, not a photo: the photo tester skips them, and their thresholds mean something else. */
const TEXT_TASKS: readonly AiPromptTask[] = ["momen_gratitude", "tanya_wam"];
const THRESHOLD_HINT: Partial<Record<AiPromptTask, string>> = {
  momen_gratitude: "Skor dari ambang tinjauan ke atas memberi bonus gratitude. Ambang lolos otomatis tidak dipakai. Besar bonus diatur di Misi, Pengaturan, Aturan poin.",
  momen_kualitas: "Tiap posting Timeline yang baru dinilai sekali. Yang ragu mendapat poin kecil sampai panitia menandainya wajar di Pemantau; besar poinnya diatur di Misi, Pengaturan, Aturan poin. AI tidak bisa memastikan sebuah foto buatan AI, jadi jangan turunkan ambang tahan terlalu rendah. Matikan centang untuk berhenti menilai.",
  tanya_wam: "Kedua ambang tidak dipakai. Matikan centang untuk menyembunyikan Tanya Moxy di aplikasi. Prompt ini hanya mengatur gaya menjawab.",
};

const THRESHOLD_LABELS: Partial<Record<AiPromptTask, [string, string]>> = { momen_kualitas: ["Tahan poin mulai dari skor", "Tandai ragu mulai dari skor"] };
const DEFAULT_LABELS = ["Ambang lolos otomatis (%)", "Ambang masuk tinjauan panitia (%)"] as const;

export function AiPromptAdmin({ initial = DEFAULT_PROMPTS, status, preview = false, children }: {
  initial?: AiPromptConfig[];
  status: AiStatusSummary;
  preview?: boolean;
  /** Shown under the connection card: Pemakaian Moxy. */
  children?: ReactNode;
}) {
  const [configs, setConfigs] = useState<AiPromptConfig[]>(initial);
  const [notice, setNotice] = useState("");
  const [savingKey, setSavingKey] = useState<AiPromptTask | null>(null);

  // Built-in prompt tester
  const [testTask, setTestTask] = useState<AiPromptTask>("misi_foto");
  const [testTitle, setTestTitle] = useState("Foto bersama di depan papan Jatim Park 1");
  const [testFile, setTestFile] = useState<File | null>(null);
  const [testPreviewUrl, setTestPreviewUrl] = useState<string>("");
  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<{ putusan: string; skor: number; alasan: string[] } | null>(null);

  function update(taskKey: AiPromptTask, patch: Partial<AiPromptConfig>) {
    setConfigs(prev => prev.map(item => (item.taskKey === taskKey ? { ...item, ...patch } : item)));
  }

  async function save(item: AiPromptConfig) {
    setSavingKey(item.taskKey);
    setNotice("");
    try {
      if (!preview) {
        const res = await fetch(mainWamAdminApi.ai, {
          method: "PUT",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item),
        });
        if (!res.ok) throw new Error("save");
      }
      setNotice(`System prompt "${item.label}" disimpan.`);
    } catch {
      setNotice(`System prompt "${item.label}" tersimpan di pratinjau lokal.`);
    } finally {
      setSavingKey(null);
    }
  }

  function onTestFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setTestFile(file);
    setTestPreviewUrl(URL.createObjectURL(file));
  }

  async function runTest() {
    setTestRunning(true);
    setTestResult(null);
    const activeCfg = configs.find(c => c.taskKey === testTask) ?? DEFAULT_PROMPTS[0];
    try {
      if (preview || !testFile) {
        await new Promise(resolve => setTimeout(resolve, 350));
        setTestResult({
          putusan: testTask === "momen_kualitas" ? "Berkualitas" : "lolos",
          skor: testTask === "momen_kualitas" ? 5 : Math.max(activeCfg.autoPassPct, 90),
          alasan: ["Simulasi pratinjau: objek utama terlihat sesuai deskripsi tugas."],
        });
        return;
      }
      const form = new FormData();
      form.append("taskKey", testTask);
      form.append("title", testTitle);
      form.append("systemPrompt", activeCfg.systemPrompt);
      form.append("autoPassPct", String(activeCfg.autoPassPct));
      form.append("reviewPct", String(activeCfg.reviewPct));
      form.append("photo", testFile);
      const res = await fetch(mainWamAdminApi.aiTest, { method: "POST", credentials: "same-origin", body: form });
      const json = await res.json().catch(() => null) as { data?: { putusan: string; skor: number; alasan: string[] } } | null;
      if (json?.data) setTestResult(json.data);
      else setTestResult({ putusan: "ragu", skor: 50, alasan: ["Penyedia AI belum siap di Super Admin."] });
    } catch {
      setTestResult({ putusan: "ragu", skor: 50, alasan: ["Gagal memanggil endpoint uji AI."] });
    } finally {
      setTestRunning(false);
    }
  }

  return (
    <div className={css.wrap}>
      <div className={css.card}>
        <div className={css.cardHead}>
          <div>
            <h2 className={css.cardTitle}>Koneksi AI terpusat (Super Admin)</h2>
            <p className={css.cardSub}>
              {status.ready
                ? `Aktif: ${status.activeProvider ?? "Penyedia AI"} · Model: ${status.activeModel ?? "-"}${status.fallbacks.length ? ` · Cadangan: ${status.fallbacks.join(", ")}` : ""}`
                : "Kunci API AI belum aktif atau menunggu konfigurasi di Super Admin."}
            </p>
            <p className={css.subText}>Kunci API disimpan terenkripsi di Super Admin dan tidak pernah ditampilkan di halaman ini.</p>
          </div>
          <div className={css.actionRow}>
            <span className={status.ready ? css.pillOk : css.pillWarn}>{status.ready ? "Terhubung" : "Cadangan manual"}</span>
            <Link href="/admin/super/ai" className={css.secondaryBtn}>
              Buka AI Super Admin <ExternalLink size={14} aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      {children}

      {notice && <div className={css.statusNote} role="status">{notice}</div>}

      {configs.map(item => (
        <section key={item.taskKey} className={css.card}>
          <div className={css.cardHead}>
            <div>
              <h3 className={css.cardTitle}>{item.label}</h3>
              <p className={css.cardSub}>{item.description}</p>
            </div>
            <label className={css.checkRow}>
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={e => update(item.taskKey, { enabled: e.target.checked })}
              />
              Aktifkan verifikasi AI
            </label>
          </div>
          <div className={css.formGrid}>
            <label className={css.field}>
              {(THRESHOLD_LABELS[item.taskKey] ?? DEFAULT_LABELS)[0]}
              <input
                type="number"
                className={css.input}
                min={50}
                max={100}
                value={item.autoPassPct}
                onChange={e => update(item.taskKey, { autoPassPct: Number(e.target.value) || 85 })}
              />
            </label>
            <label className={css.field}>
              {(THRESHOLD_LABELS[item.taskKey] ?? DEFAULT_LABELS)[1]}
              <input
                type="number"
                className={css.input}
                min={0}
                max={99}
                value={item.reviewPct}
                onChange={e => update(item.taskKey, { reviewPct: Number(e.target.value) || 50 })}
              />
            </label>
          </div>
          {THRESHOLD_HINT[item.taskKey] && <p className={css.subText}>{THRESHOLD_HINT[item.taskKey]}</p>}
          <label className={css.field}>
            System Prompt ({item.label})
            <textarea
              className={css.textarea}
              style={{ minHeight: 112, fontFamily: "ui-monospace, monospace", fontSize: 13 }}
              value={item.systemPrompt}
              onChange={e => update(item.taskKey, { systemPrompt: e.target.value })}
            />
          </label>
          <div className={css.actionRow}>
            <button type="button" className={css.primaryBtn} disabled={savingKey === item.taskKey} onClick={() => void save(item)}>
              <Save size={15} aria-hidden /> {savingKey === item.taskKey ? "Menyimpan" : "Simpan prompt"}
            </button>
            <button
              type="button"
              className={css.secondaryBtn}
              onClick={() => update(item.taskKey, { systemPrompt: DEFAULT_AI_PROMPTS[item.taskKey].systemPrompt, autoPassPct: 85, reviewPct: 50 })}
            >
              <RotateCcw size={14} aria-hidden /> Reset bawaan
            </button>
          </div>
        </section>
      ))}

      <section className={css.card}>
        <h3 className={css.cardTitle}>Uji System Prompt dengan foto</h3>
        <div className={css.formGrid}>
          <label className={css.field}>
            Jenis verifikasi
            <select className={css.select} value={testTask} onChange={e => { const task = e.target.value as AiPromptTask; setTestTask(task); setTestResult(null); setTestTitle(task === "momen_kualitas" ? "" : "Foto bersama di depan papan Jatim Park 1"); }}>
              {configs.filter(c => !TEXT_TASKS.includes(c.taskKey)).map(c => <option key={c.taskKey} value={c.taskKey}>{c.label}</option>)}
            </select>
          </label>
          <label className={css.field}>
            {testTask === "momen_kualitas" ? "Caption posting (boleh kosong)" : "Contoh instruksi misi / wahana"}
            <input className={css.input} value={testTitle} onChange={e => setTestTitle(e.target.value)} />
          </label>
        </div>
        <div className={css.actionRow}>
          {testPreviewUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- local preview blob
            <img src={testPreviewUrl} alt="Foto uji" className={css.thumb} />
          )}
          <label className={css.secondaryBtn}>
            Pilih foto uji
            <input type="file" accept="image/*" hidden onChange={onTestFile} />
          </label>
          <button type="button" className={css.primaryBtn} disabled={testRunning} onClick={() => void runTest()}>
            <FlaskConical size={15} aria-hidden /> {testRunning ? "Menguji" : "Jalankan uji"}
          </button>
        </div>
        {testResult && (
          <div className={css.editPanel}>
            <div className={css.actionRow}>
              <span className={testResult.putusan === "lolos" || testResult.putusan === "Berkualitas" ? css.pillOk : css.pillWarn}>
                Putusan: {testResult.putusan}
              </span>
              <strong>{testTask === "momen_kualitas" ? `Skor tertinggi: ${testResult.skor}` : `Skor keyakinan: ${testResult.skor}%`}</strong>
            </div>
            <p className={css.cardSub}>{testResult.alasan.join(" · ")}</p>
          </div>
        )}
      </section>
    </div>
  );
}
