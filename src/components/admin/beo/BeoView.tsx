"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronDown, Download, Printer, Save } from "lucide-react";
import { BriefForm } from "@/components/admin/beo/BriefForm";
import { Button, ButtonLink, Field, Notice } from "@/components/ui";
import { beoActions, beoStatuses, beoStatusLabels, type BeoAction, type BeoRevision, type BeoState, type BeoSummary } from "@/lib/beo";
import { beoDocument, beoVersionInfo, beoVersionParam } from "@/lib/beo-document";
import { emptyBrief, mealPlace, namedGuests, type BriefState } from "@/lib/hosting-brief";
import { formatDateTime, formatTime } from "@/lib/format";
import { tzLabel } from "@/lib/timezones";
import type { EventRecord } from "@/lib/types";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { BeoSheets } from "@/components/admin/beo/BeoSheet";
import styles from "@/components/admin/admin.module.css";
import { adminApi, adminEventPath } from "@/lib/routes";

const actionLabels: Record<BeoAction, string> = {
  save: "Simpan draf", set: "Tetapkan angka", revise: "Simpan revisi", final: "Tandai final", done: "Tandai selesai", reopen: "Buka lagi untuk revisi",
};
const actionHints: Partial<Record<BeoAction, string>> = {
  set: "Biasanya H-3. Setelah ditetapkan, angka hanya berubah lewat revisi beralasan.",
  final: "Biasanya H-1, angka terakhir untuk penyedia.",
};

type StepId = "brief" | "angka" | "makanan" | "jadwal";

/** One part of the BEO: numbered, with its state in one line when closed. Content stays mounted, so closing never loses typing. */
function BeoStep({ id, n, title, summary, open, onToggle, children }: { id: StepId; n: number; title: string; summary: string; open: boolean; onToggle: (open: boolean) => void; children: React.ReactNode }) {
  return <details id={`beo-step-${id}`} className={styles.beoStep} open={open} onToggle={event => onToggle(event.currentTarget.open)}>
    <summary><span className={styles.beoStepNo} aria-hidden="true">{n}</span><span className={styles.beoStepText}><strong>{title}</strong><small>{summary}</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
    <div className={styles.beoStepBody}>{children}</div>
  </details>;
}

type Props = { event: EventRecord; summary: BeoSummary; initial: BeoState; revisions: BeoRevision[]; migrated: boolean; brief?: BriefState; startTab?: "sheet" | "brief"; /** Places to eat to pick from (office plan and WAM rooms). */ places?: string[] };

/**
 * The BEO for hospitality, in one page of four parts: the brief first, then the preparation sheet (numbers, food and allergies, access
 * needs, the service schedule, and the Draf → Ditetapkan → Revisi → Final → Selesai flow) and the
 * hosting brief from whoever invited the guest. Beside them, the printed pages as they will come
 * out, following every keystroke; printing and PDF take both pages at once.
 */
export function BeoView({ event, summary, initial, revisions, migrated, brief: initialBrief = { brief: emptyBrief(), version: 0, migrated: false }, startTab = "sheet", places = [] }: Props) {
  const router = useRouter();
  // Every part opens in place; the brief and the numbers start open (the brief first when asked), the read-only parts closed.
  const [open, setOpen] = useState<Record<StepId, boolean>>({ brief: true, angka: startTab === "sheet", makanan: false, jadwal: false });
  const [state, setState] = useState(initial);
  const [prepared, setPrepared] = useState(initial.prepared_count === null ? "" : String(initial.prepared_count));
  const [notes, setNotes] = useState(initial.notes);
  const [reason, setReason] = useState("");
  const [revising, setRevising] = useState(false);
  const [brief, setBrief] = useState(initialBrief.brief);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const editable = state.status === "draft" || revising;
  const actions = beoActions(state.status);
  const count = prepared.trim() === "" ? null : Number(prepared);
  const stale = state.locked_at ? summary.changedSinceLock : 0;
  const preview = useMemo(() => beoDocument(event, summary, { ...state, prepared_count: count, notes }, revisions, "internal", brief), [event, summary, state, count, notes, revisions, brief]);

  async function run(action: BeoAction) {
    if (action === "revise" && !revising) { setRevising(true); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await adminRequest<BeoState>(adminApi(event.id, "beo"), {
        method: "PUT",
        body: JSON.stringify({ action, version: state.version, prepared_count: count, notes, ...(action === "revise" ? { reason } : {}) }),
      });
      if (result.data) setState(result.data);
      setRevising(false); setReason("");
      setMessage(result.message);
      // Revisions and the "needs review" count come from the server.
      if (action !== "save") router.refresh();
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  const named = namedGuests(brief).length;
  const briefSummary = named === 0 ? "Belum diisi" : [`${named} tamu`, brief.meals.length ? `${brief.meals.length} waktu makan` : "", brief.meal_places.length ? mealPlace(brief) : ""].filter(Boolean).join(" · ");
  const numbersSummary = `${beoStatusLabels[state.status]} · disiapkan ${state.prepared_count ?? "—"} · RSVP hadir ${summary.attending}${stale > 0 ? " · perlu ditinjau" : ""}`;
  const foodSummary = `${summary.dietary.reduce((sum, item) => sum + item.count, 0)} kebutuhan makanan · ${summary.allergies.length} alergi · ${summary.access.length} akses khusus`;
  const scheduleSummary = `${summary.schedule.length} acara${revisions.length ? ` · ${revisions.length} revisi` : ""}`;
  const steps: { id: StepId; label: string }[] = [{ id: "brief", label: "Tamu" }, { id: "angka", label: "Angka" }, { id: "makanan", label: "Makanan" }, { id: "jadwal", label: "Jadwal" }];
  const time = (value: string) => formatTime(value, event.timezone);
  return <div className={styles.beoLayout}>
    <div className={styles.beo}>
      <nav className={styles.beoJump} aria-label="Lompat ke bagian">
        {steps.map((step, index) => <a key={step.id} href={`#beo-step-${step.id}`} onClick={() => setOpen(current => ({ ...current, [step.id]: true }))}><span aria-hidden="true">{index + 1}</span> {step.label}</a>)}
      </nav>

      <div className={styles.beo}>
        {!migrated && <Notice tone="warning">Angka persiapan dan status BEO menunggu migrasi <code>202610210001_event_beo.sql</code>. Rekap di bawah sudah bisa dibaca dan dicetak.</Notice>}

        <BeoStep id="brief" n={1} title="Tamu & kunjungan" summary={briefSummary} open={open.brief} onToggle={value => setOpen(current => ({ ...current, brief: value }))}>
          <BriefForm event={event} places={places} initial={initialBrief} brief={brief} onChange={setBrief} />
        </BeoStep>

        <BeoStep id="angka" n={2} title="Angka & status" summary={numbersSummary} open={open.angka} onToggle={value => setOpen(current => ({ ...current, angka: value }))}>
        <ol className={styles.beoSteps} aria-label="Status BEO">
          {beoStatuses.map(status => <li key={status} aria-current={state.status === status ? "step" : undefined}>{beoStatusLabels[status]}</li>)}
        </ol>
        {stale > 0 && <Notice tone="warning" role="status"><AlertTriangle size={16} aria-hidden="true" /> Perlu ditinjau: {stale} jawaban RSVP masuk atau berubah setelah angka ditetapkan.</Notice>}

        <div className={styles.beoNumbers}>
          <div><span>Perkiraan dari survei</span><strong>{summary.estimate ?? "—"}</strong></div>
          <div><span>RSVP hadir</span><strong>{summary.attending}</strong><small>{summary.answeredYes} jawaban, termasuk pendamping</small>
            <Link className={styles.beoAdd} href={adminEventPath(event, "responses", { tambah: "1" })}>Ada yang menjawab lewat telepon? Tambah jawaban</Link></div>
          <div className={styles.beoPrepared}><span>Jumlah disiapkan</span><strong>{state.prepared_count ?? "—"}</strong></div>
        </div>

        {migrated && <section className={styles.guestCard} aria-labelledby="beo-form-title">
          <h2 id="beo-form-title" className={styles.guestCardTitle}>Angka untuk penyedia</h2>
          <Field label="Jumlah porsi/pax disiapkan" name="beo-prepared" hint={`RSVP hadir saat ini ${summary.attending}. Tambahkan cadangan bila perlu.`}>
            <input id="beo-prepared" inputMode="numeric" value={prepared} disabled={!editable || busy} onChange={e => setPrepared(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </Field>
          <Field label="Catatan untuk tim dan penyedia (opsional)" name="beo-notes" hint="Misalnya ruang, parkir, jam snack. Ikut tercetak di versi penyedia; jangan tulis nomor telepon tamu.">
            <textarea id="beo-notes" rows={3} maxLength={4000} value={notes} disabled={!editable || busy} onChange={e => setNotes(e.target.value)} />
          </Field>
          {revising && <Field label="Alasan revisi" name="beo-reason" hint="Contoh: klien menambah 5 tamu. Tercatat di riwayat.">
            <input id="beo-reason" maxLength={500} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} />
          </Field>}
          {error && <Notice tone="error" role="alert">{error}</Notice>}
          {message && <p role="status" className={styles.guestMessage}>{message}</p>}
          <div className={styles.qrActions}>
            {actions.map(action => <Button key={action} type="button" variant={action === "save" || (action === "revise" && !revising) || action === "reopen" ? "secondary" : "primary"} disabled={busy || (action === "revise" && revising && !reason.trim())} onClick={() => void run(action)}>
              {action === "save" && <Save size={16} aria-hidden="true" />} {action === "revise" && !revising ? "Revisi angka" : actionLabels[action]}
            </Button>)}
            {revising && <Button type="button" variant="secondary" disabled={busy} onClick={() => { setRevising(false); setPrepared(state.prepared_count === null ? "" : String(state.prepared_count)); setNotes(state.notes); }}>Batal</Button>}
          </div>
          {actions.map(action => actionHints[action] && <p key={action} className="field-hint">{actionLabels[action]}: {actionHints[action]}</p>)}
        </section>}
        </BeoStep>

        <BeoStep id="makanan" n={3} title="Makanan & akses" summary={foodSummary} open={open.makanan} onToggle={value => setOpen(current => ({ ...current, makanan: value }))}>
        <section className={styles.beoSection} aria-labelledby="beo-food">
          <h2 id="beo-food">Makanan</h2>
          {summary.dietary.length === 0 ? <p>Belum ada kebutuhan makanan khusus dari tamu yang hadir.</p> : <ul className={styles.beoCounts}>
            {summary.dietary.map(item => <li key={item.key}><strong>{item.count}</strong> {item.label}</li>)}
          </ul>}
          <p className="field-hint">Dihitung per jawaban, bukan per orang: satu tamu bisa vegetarian sekaligus alergi.</p>
          {summary.allergies.length > 0 && <div className={styles.tableWrap}><table className={styles.table}>
            <caption>Alergi</caption>
            <thead><tr><th scope="col">Tamu</th><th scope="col">Alergen</th></tr></thead>
            <tbody>{summary.allergies.map((item, index) => <tr key={index}>
              <td>{item.name}</td><td>{item.details || "Belum dirinci, tanyakan ke tamu"}</td>
            </tr>)}</tbody>
          </table></div>}
          {summary.otherFood.length > 0 && <div className={styles.tableWrap}><table className={styles.table}>
            <caption>Makanan lainnya</caption>
            <thead><tr><th scope="col">Tamu</th><th scope="col">Keterangan</th></tr></thead>
            <tbody>{summary.otherFood.map((item, index) => <tr key={index}><td>{item.name.split(/\s+/)[0]}</td><td>{item.details || "—"}</td></tr>)}</tbody>
          </table></div>}
        </section>

        <section className={styles.beoSection} aria-labelledby="beo-access">
          <h2 id="beo-access">Akses khusus</h2>
          {summary.access.length === 0 ? <p>Tidak ada kebutuhan akses dari tamu yang hadir.</p> : <ul className={styles.beoList}>
            {summary.access.map((item, index) => <li key={index}><strong>{item.name}</strong>: {[...item.needs, item.other].filter(Boolean).join(", ")}</li>)}
          </ul>}
        </section>

        {summary.declined.length > 0 && <section className={styles.beoSection} aria-labelledby="beo-declined">
          <h2 id="beo-declined">Tidak hadir / batal</h2>
          <ul className={styles.beoList}>{summary.declined.map((item, index) => <li key={index}><s>{item.name}</s>{item.changed && <> · batal setelah angka ditetapkan</>}</li>)}</ul>
          <p className="field-hint">Tidak dihitung di jumlah hadir, tetap dicatat supaya perubahannya bisa ditelusuri.</p>
        </section>}

        </BeoStep>

        <BeoStep id="jadwal" n={4} title="Jadwal & riwayat" summary={scheduleSummary} open={open.jadwal} onToggle={value => setOpen(current => ({ ...current, jadwal: value }))}>
        <section className={styles.beoSection} aria-labelledby="beo-schedule">
          <h2 id="beo-schedule">Jadwal layanan <small>({tzLabel(event.timezone)})</small></h2>
          {summary.schedule.length === 0 ? <p>Rundown belum diisi di editor acara.</p> : <ol className={styles.beoList}>
            {summary.schedule.map(item => <li key={item.id}><strong>{time(item.starts_at)}–{time(item.ends_at)}</strong> {item.title}</li>)}
          </ol>}
        </section>

        {revisions.length > 0 && <section className={styles.beoSection} aria-labelledby="beo-history">
          <h2 id="beo-history">Riwayat</h2>
          <ol className={styles.beoList}>{revisions.map(rev => <li key={rev.id}>
            <strong>Versi {rev.version} · {beoStatusLabels[rev.status]}</strong> · {formatDateTime(rev.at, event.timezone)} · disiapkan {rev.prepared_count ?? "—"}, RSVP hadir {rev.attending}
            {rev.reason && <> · “{rev.reason}”</>}{rev.device_id && <> · perangkat {rev.device_id.slice(0, 8)}</>}
          </li>)}</ol>
        </section>}
        </BeoStep>
      </div>
    </div>

    <aside className={styles.beoPreview} aria-label="Pratinjau lembar BEO">
      <ExportBar eventId={event.id} pages={preview.brief ? 2 : 1} />
      <div className={styles.beoPaper}><BeoSheets doc={preview} /></div>
      <p className="field-hint">Lembar ikut berubah saat jumlah, catatan, atau brief diubah. Yang belum disimpan belum ikut tercetak.</p>
    </aside>
  </div>;
}

/** Print and PDF take every page at once; the supplier version is a small extra. */
function ExportBar({ eventId, pages }: { eventId: string; pages: number }) {
  return <div className={styles.beoExportBar}>
    <ButtonLink variant="secondary" href={adminEventPath(eventId, "beo-print")} target="_blank" rel="noopener noreferrer"><Printer size={16} aria-hidden="true" /> Cetak semua<span className="sr-only"> (tab baru)</span></ButtonLink>
    <ButtonLink href={adminApi(eventId, "beo/pdf")} download><Download size={16} aria-hidden="true" /> Unduh PDF{pages > 1 ? ` (${pages} halaman)` : ""}</ButtonLink>
    <a className={styles.beoVendorLink} href={adminApi(eventId, "beo/pdf", { versi: beoVersionParam.vendor })} download title={beoVersionInfo.vendor.includes}>Unduh versi penyedia</a>
  </div>;
}
