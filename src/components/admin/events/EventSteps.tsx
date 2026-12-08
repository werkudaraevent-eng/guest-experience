"use client";

import { useState, type ReactNode } from "react";
import { Camera, Check, ChevronDown, ClipboardList, Lock, Mail, MessageSquare, Pencil, Send, UserCheck, Users } from "lucide-react";
import { ButtonLink, Notice } from "@/components/ui";
import { visitChecks, type StepId, type VisitSummary } from "@/lib/event-steps";
import styles from "@/components/admin/admin.module.css";

export type StepsData = {
  summary: VisitSummary;
  when: string; place: string; host: string;
  guests: { name: string; detail: string }[];
  meals: string; mealPlaces: string; purpose: string;
  invitations: number; sent: number; photos: number;
  /** Where each step's work happens: the editor, the brief, the invitations, and so on. */
  hrefs: { edit: string; brief: string; sheet: string; invitations: string; responses: string; gallery: string; feedback: string };
};

const chip = { done: "Selesai", now: "Kerjakan", todo: "Belum", locked: "Terkunci" } as const;
const where: Record<string, keyof StepsData["hrefs"]> = { "Nama kunjungan": "edit", Tempat: "edit", "Yang mengundang (PIC)": "brief", "Minimal 1 tamu": "brief", "Acara diterbitkan": "edit" };

/** One step, in the BEO's own form: details with a number (a tick when done), a state chip, and a body that opens in place. */
function Step({ n, id, title, note, summary, state, open, onToggle, children }: { n: number; id: StepId; title: string; note?: string; summary: string; state: "done" | "now" | "todo" | "locked"; open: boolean; onToggle: (open: boolean) => void; children: ReactNode }) {
  if (state === "locked") return <li id={`langkah-${id}`}><div className={styles.beoStep} data-state="locked"><div className={styles.stepLockedRow}>
    <span className={styles.beoStepNo} data-state="locked" aria-hidden="true"><Lock size={14} /></span>
    <span className={styles.beoStepText}><strong>{title}</strong><small>{summary}</small></span>
    <span className={styles.stepChip}>{chip.locked}</span>
  </div></div></li>;
  return <li id={`langkah-${id}`}><details className={styles.beoStep} data-state={state} open={open} onToggle={event => onToggle(event.currentTarget.open)}>
    <summary>
      <span className={styles.beoStepNo} data-state={state} aria-hidden="true">{state === "done" ? <Check size={15} strokeWidth={3} /> : n}</span>
      <span className={styles.beoStepText}><strong>{title}{note && <em> · {note}</em>}</strong><small>{summary}</small></span>
      <span className={styles.stepChip} data-state={state}>{chip[state]}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </summary>
    <div className={styles.beoStepBody}><div className={styles.guestCard}>{children}</div></div>
  </details></li>;
}

const Row = ({ label, value }: { label: string; value: string }) => <p className={styles.stepRow}><span className={styles.beoLabel}>{label}</span><span>{value || "Belum diisi"}</span></p>;

/** An event's step list (Ringkasan) for hosting a visit: what is done, what is next, and a button to the page where each part is done. */
export function EventSteps({ data }: { data: StepsData }) {
  const { summary, hrefs } = data;
  const first = summary.steps.find(step => step.state === "now")?.id ?? "kirim";
  const [open, setOpen] = useState<string>(first);
  const bind = (id: StepId) => ({ open: open === id, onToggle: (next: boolean) => setOpen(current => next ? id : current === id ? "" : current) });
  const by = (id: StepId) => summary.steps.find(step => step.id === id)!;
  const step = (id: StepId, n: number, children: ReactNode) => { const s = by(id); return <Step key={id} n={n} id={id} title={s.title} note={s.note} summary={s.summary} state={s.state} {...bind(id)}>{children}</Step>; };

  return <div className={styles.beo}>
    <p className="field-hint" role="status">{summary.done} dari {summary.total} langkah selesai{!summary.sent && summary.missing.length === 0 ? ". Siap dikirim ke tamu." : ""}</p>
    <ol className={styles.stepList} aria-label="Langkah hosting tamu">
      {step("dasar", 1, <>
        <Row label="Waktu" value={data.when} /><Row label="Tempat" value={data.place} /><Row label="Yang mengundang" value={data.host} />
        <div className={styles.stepActions}>
          <ButtonLink href={hrefs.edit} variant="secondary"><Pencil size={16} aria-hidden="true" /> Ubah waktu dan tempat</ButtonLink>
          <ButtonLink href={hrefs.brief} variant="secondary"><Users size={16} aria-hidden="true" /> Ubah yang mengundang</ButtonLink>
        </div>
      </>)}
      {step("tamu", 2, <>
        {data.guests.length ? <ol className={styles.briefGuests}>{data.guests.map((guest, index) => <li key={index} className={styles.briefGuest}><strong>{guest.name}</strong>{guest.detail && <p className="field-hint">{guest.detail}</p>}</li>)}</ol> : <p className="field-hint">Belum ada tamu.</p>}
        <div className={styles.stepActions}><ButtonLink href={hrefs.brief} variant={data.guests.length ? "secondary" : "primary"}><Users size={16} aria-hidden="true" /> {data.guests.length ? "Tambah atau ubah tamu" : "Tambah tamu"}</ButtonLink></div>
      </>)}
      {step("hosp", 3, <>
        <Row label="Konsumsi" value={data.meals} /><Row label="Tempat makan" value={data.mealPlaces} /><Row label="Tujuan dan agenda" value={data.purpose} />
        <p className="field-hint">Tim hospitality dan GA membaca isian ini sebagai lembar persiapan. Tidak perlu menyalin ulang.</p>
        <div className={styles.stepActions}>
          <ButtonLink href={hrefs.brief} variant="secondary"><Pencil size={16} aria-hidden="true" /> Isi untuk hospitality</ButtonLink>
          <ButtonLink href={hrefs.sheet} variant="secondary"><ClipboardList size={16} aria-hidden="true" /> Lihat lembar persiapan</ButtonLink>
        </div>
      </>)}
      {step("kirim", 4, <>
        <ul className={styles.stepCheck}>{visitChecks.map(label => { const ok = !summary.missing.includes(label); return <li key={label} data-ok={ok || undefined}>
          <span aria-hidden="true">{ok ? <Check size={14} strokeWidth={3} /> : ""}</span>{label}{!ok && <a className={styles.briefAdd} href={hrefs[where[label]]}>Isi sekarang</a>}
        </li>; })}</ul>
        {summary.missing.length > 0 && <Notice tone="warning">Tautan pribadi belum bisa dibuka tamu sebelum yang di atas lengkap.</Notice>}
        <p className="field-hint">{data.invitations ? `${data.invitations} tautan pribadi dibuat, ${data.sent} sudah dikirim.` : "Belum ada tautan pribadi."}</p>
        <div className={styles.stepActions}><ButtonLink href={hrefs.invitations}><Send size={16} aria-hidden="true" /> {data.invitations ? "Kirim tautan ke tamu" : "Buat dan kirim tautan pribadi"}</ButtonLink></div>
      </>)}
      {step("harih", 5, <div className={styles.stepActions}>
        <ButtonLink href={hrefs.responses} variant="secondary"><UserCheck size={16} aria-hidden="true" /> Tamu yang hadir</ButtonLink>
        <ButtonLink href={hrefs.gallery} variant="secondary"><Camera size={16} aria-hidden="true" /> Unggah foto kunjungan</ButtonLink>
      </div>)}
      {step("setelah", 6, <div className={styles.stepActions}>
        <ButtonLink href={hrefs.invitations}><Mail size={16} aria-hidden="true" /> Kirim terima kasih dan survei</ButtonLink>
        <ButtonLink href={hrefs.gallery} variant="secondary"><Camera size={16} aria-hidden="true" /> Bagikan galeri ke tamu</ButtonLink>
        <ButtonLink href={hrefs.feedback} variant="secondary"><MessageSquare size={16} aria-hidden="true" /> Lihat survei</ButtonLink>
      </div>)}
    </ol>
  </div>;
}
