"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Camera, Check, ChevronDown, ClipboardList, Lock, Mail, MessageSquare, Rocket, Save, Send, UserCheck, Users } from "lucide-react";
import { Button, ButtonLink, Field, Notice } from "@/components/ui";
import { BriefForm, inviteGuests } from "@/components/admin/beo/BriefForm";
import { visitChecks, type StepId, type VisitSummary } from "@/lib/event-steps";
import { namedGuests, type BriefState, type HostingBrief } from "@/lib/hosting-brief";
import { fromZoneInput, toZoneInput } from "@/lib/format";
import { adminApi, adminEventsApi } from "@/lib/routes";
import type { EventRecord } from "@/lib/types";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import styles from "@/components/admin/admin.module.css";

export type StepsData = {
  summary: VisitSummary;
  event: EventRecord;
  /** The hosting brief as saved, with the version the next save must carry. */
  brief: BriefState;
  places: string[];
  invitations: number; sent: number; photos: number;
  /** Where the later steps work: the sheet, the invitations, and so on. */
  hrefs: { sheet: string; invitations: string; responses: string; gallery: string; feedback: string };
};

type Basics = { title: string; starts_at: string; venue_name: string; address: string };
type Note = { id: StepId; tone: "ok" | "error"; text: string } | null;

const chip = { done: "Selesai", now: "Kerjakan", todo: "Belum", locked: "Terkunci" } as const;
/** Which card fixes each missing item of the send checklist; "terbit" is the publish button in the same card. */
const fixIn: Record<string, StepId | "terbit"> = { "Nama kunjungan": "dasar", Tempat: "dasar", "Yang mengundang (PIC)": "dasar", "Minimal 1 tamu": "tamu", "Acara diterbitkan": "terbit" };
const order: StepId[] = ["dasar", "tamu", "hosp", "kirim", "harih", "setelah"];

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

/**
 * An event's step list (Ringkasan) for hosting a visit. Every step is filled in its own card: the visit,
 * the guests and what hospitality needs save through the same calls as the editor and the BEO, so nobody
 * has to leave this page until the links go out.
 */
export function EventSteps({ data }: { data: StepsData }) {
  const router = useRouter();
  const { summary, hrefs, event } = data;
  const first = summary.steps.find(step => step.state === "now")?.id ?? "kirim";
  const [open, setOpen] = useState<string>(first);
  const bind = (id: StepId) => ({ open: open === id, onToggle: (next: boolean) => setOpen(current => next ? id : current === id ? "" : current) });
  const by = (id: StepId) => summary.steps.find(step => step.id === id)!;

  const start = (): Basics => ({ title: event.title, starts_at: toZoneInput(event.starts_at, event.timezone), venue_name: event.venue_name, address: event.address });
  const [basics, setBasics] = useState<Basics>(start);
  const [savedBasics, setSavedBasics] = useState<Basics>(start);
  const [brief, setBrief] = useState<HostingBrief>(data.brief.brief);
  const [state, setState] = useState<BriefState>(data.brief);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [made, setMade] = useState("");
  const dirty = JSON.stringify(basics) !== JSON.stringify(savedBasics) || JSON.stringify(brief) !== JSON.stringify(state.brief);
  const named = namedGuests(brief).length;

  const set = (patch: Partial<Basics>) => { setBasics(current => ({ ...current, ...patch })); setNote(null); };
  const change = (next: HostingBrief) => { setBrief(next); setNote(null); };

  /** The editor's own save: the whole event comes back with what changed, so nothing else in it is touched. */
  async function saveEvent(patch: Partial<EventRecord>) {
    const url = `${adminEventsApi}/${event.id}`;
    const current = await adminRequest<EventRecord>(url);
    await adminRequest(url, { method: "PUT", body: JSON.stringify({ ...current.data, ...patch }) });
  }

  /** Saves what changed in any card, then goes on to the next step when asked. */
  async function save(id: StepId, advance: boolean) {
    setBusy(true); setNote(null);
    try {
      if (JSON.stringify(basics) !== JSON.stringify(savedBasics)) {
        await saveEvent({ title: basics.title.trim(), starts_at: fromZoneInput(basics.starts_at, event.timezone) ?? event.starts_at, venue_name: basics.venue_name.trim(), address: basics.address.trim() });
        setSavedBasics(basics);
      }
      if (JSON.stringify(brief) !== JSON.stringify(state.brief)) {
        const result = await adminRequest<BriefState>(adminApi(event.id, "beo/brief"), { method: "PUT", body: JSON.stringify({ brief, version: state.version }) });
        if (result.data) { setState({ ...state, ...result.data }); setBrief(result.data.brief); }
      }
      router.refresh();
      if (advance) { const next = order[order.indexOf(id) + 1]; if (next) setOpen(next); }
      else setNote({ id, tone: "ok", text: "Tersimpan." });
    } catch (cause) { setNote({ id, tone: "error", text: errorMessage(cause) }); }
    finally { setBusy(false); }
  }

  async function publish() {
    setBusy(true); setNote(null);
    try { await saveEvent({ status: "published" }); router.refresh(); setNote({ id: "kirim", tone: "ok", text: "Acara diterbitkan." }); }
    catch (cause) { setNote({ id: "kirim", tone: "error", text: errorMessage(cause) }); }
    finally { setBusy(false); }
  }

  async function makeLinks() {
    setBusy(true); setNote(null);
    try { setMade(await inviteGuests(event.id, brief)); router.refresh(); }
    catch (cause) { setNote({ id: "kirim", tone: "error", text: errorMessage(cause) }); }
    finally { setBusy(false); }
  }

  const footer = (id: StepId, last = false) => <>
    {note?.id === id && (note.tone === "error" ? <Notice tone="error" role="alert">{note.text}</Notice> : <p role="status" className={styles.guestMessage}>{note.text}</p>)}
    <div className={styles.stepActions}>
      <Button type="button" disabled={busy} onClick={() => dirty ? void save(id, !last) : setOpen(order[order.indexOf(id) + 1] ?? "")}>
        {dirty ? <Save size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />} {dirty ? (last ? "Simpan" : "Simpan dan lanjut") : "Lanjut"}
      </Button>
      {dirty && !last && <Button type="button" variant="secondary" disabled={busy} onClick={() => void save(id, false)}>Simpan saja</Button>}
    </div>
    {dirty && <p className="field-hint">Ada isian yang belum disimpan.</p>}
  </>;

  const step = (id: StepId, n: number, children: ReactNode) => { const s = by(id); return <Step key={id} n={n} id={id} title={s.title} note={s.note} summary={s.summary} state={s.state} {...bind(id)}>{children}</Step>; };
  const off = !data.brief.migrated;
  const links = data.invitations;

  return <div className={styles.beo}>
    <p className="field-hint" role="status">{summary.done} dari {summary.total} langkah selesai{!summary.sent && summary.missing.length === 0 ? ". Siap dikirim ke tamu." : ""}</p>
    {off && <Notice tone="warning">Isian tamu dan hospitality menunggu migrasi <code>202610270001_hosting_brief.sql</code>.</Notice>}
    <ol className={styles.stepList} aria-label="Langkah hosting tamu">
      {step("dasar", 1, <>
        <Field label="Nama kunjungan" name="ringkasan-title"><input id="ringkasan-title" maxLength={150} placeholder="Kunjungan PT Sinar Abadi" value={basics.title} disabled={busy} onChange={e => set({ title: e.target.value })} /></Field>
        <Field label="Mulai" name="ringkasan-start" hint={`Jam ${event.timezone === "Asia/Jakarta" ? "WIB" : event.timezone}.`}><input id="ringkasan-start" type="datetime-local" value={basics.starts_at} disabled={busy} onChange={e => set({ starts_at: e.target.value })} /></Field>
        <div className={styles.beoPair}>
          <Field label="Tempat" name="ringkasan-venue"><input id="ringkasan-venue" maxLength={150} placeholder="Kantor Werkudara" value={basics.venue_name} disabled={busy} onChange={e => set({ venue_name: e.target.value })} /></Field>
          <Field label="Alamat (opsional)" name="ringkasan-address"><input id="ringkasan-address" maxLength={300} value={basics.address} disabled={busy} onChange={e => set({ address: e.target.value })} /></Field>
        </div>
        <BriefForm event={event} initial={state} brief={brief} onChange={change} places={data.places} part="dasar" disabled={busy} />
        {footer("dasar")}
      </>)}
      {step("tamu", 2, <>
        <BriefForm event={event} initial={state} brief={brief} onChange={change} places={data.places} part="tamu" disabled={busy} />
        {footer("tamu")}
      </>)}
      {step("hosp", 3, <>
        <p className="field-hint">Tim hospitality dan GA membaca isian ini sebagai lembar persiapan. Tidak perlu menyalin ulang.</p>
        <BriefForm event={event} initial={state} brief={brief} onChange={change} places={data.places} part="hosp" disabled={busy} />
        {footer("hosp")}
        <div className={styles.stepActions}><ButtonLink href={hrefs.sheet} variant="secondary"><ClipboardList size={16} aria-hidden="true" /> Lihat lembar persiapan</ButtonLink></div>
      </>)}
      {step("kirim", 4, <>
        <ul className={styles.stepCheck}>{visitChecks.map(label => { const ok = !summary.missing.includes(label); const fix = fixIn[label]; return <li key={label} data-ok={ok || undefined}>
          <span aria-hidden="true">{ok ? <Check size={14} strokeWidth={3} /> : ""}</span>{label}
          {!ok && fix === "terbit" && <button type="button" className={styles.briefAdd} disabled={busy || dirty} onClick={() => void publish()}><Rocket size={14} aria-hidden="true" /> Terbitkan</button>}
          {!ok && fix !== "terbit" && <button type="button" className={styles.briefAdd} onClick={() => { setOpen(fix); document.getElementById(`langkah-${fix}`)?.scrollIntoView({ block: "start" }); }}>Isi sekarang</button>}
        </li>; })}</ul>
        {summary.missing.length > 0 && <Notice tone="warning">Tautan pribadi belum bisa dibuka tamu sebelum yang di atas lengkap.</Notice>}
        {dirty && <Notice tone="warning">Ada isian yang belum disimpan di langkah sebelumnya. Simpan dulu supaya tautannya memakai data terbaru.</Notice>}
        <p className="field-hint">{links ? `${links} tautan pribadi dibuat, ${data.sent} sudah dikirim.` : "Belum ada tautan pribadi."}{made ? ` ${made}` : ""}</p>
        {note?.id === "kirim" && (note.tone === "error" ? <Notice tone="error" role="alert">{note.text}</Notice> : <p role="status" className={styles.guestMessage}>{note.text}</p>)}
        <div className={styles.stepActions}>
          {named > 0 && <Button type="button" variant={links ? "secondary" : "primary"} disabled={busy || dirty || off} onClick={() => void makeLinks()}><Users size={16} aria-hidden="true" /> {links ? "Buat tautan tamu yang baru" : `Buat tautan untuk ${named} tamu`}</Button>}
          <ButtonLink href={hrefs.invitations} variant={links ? "primary" : "secondary"}><Send size={16} aria-hidden="true" /> {links ? "Kirim tautan ke tamu" : "Buka daftar tautan"}</ButtonLink>
        </div>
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
