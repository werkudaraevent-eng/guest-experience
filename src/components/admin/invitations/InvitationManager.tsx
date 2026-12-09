"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { Ban, ChevronDown, Copy, FileUp, Link2, MessageCircle, Minus, MoreHorizontal, Pencil, Plus, QrCode, RefreshCw, Search, Send, ShieldAlert, UserPlus, X } from "lucide-react";
import { Button, Field, Notice } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { localPhone, MAX_COMPANIONS, MAX_IMPORT, parseGuestList, type ParsedGuest } from "@/lib/guest-import";
import { invitationLink, invitationMessage, whatsappUrl, type MessageKind } from "@/lib/invitation-messages";
import { parseContactPhone } from "@/lib/contact-phone";
import type { EventRecord } from "@/lib/types";
import type { EventInvitation } from "@/lib/server/invitations";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import styles from "@/components/admin/admin.module.css";
import g from "./guests.module.css";
import { Sheet, sheetCss as s } from "@/components/admin/shared/Sheet";
import { adminApi } from "@/lib/routes";

/*
 * Daftar tamu (2 Dec 2026, pattern "Daftar" of docs/standar-admin.md; replaces the long page of 27 Nov 2026):
 * one row of tools, the numbers as filters, one short line per guest with one status, the details and
 * the rarer actions in the guest's own sheet, several guests at once from a bar at the bottom.
 */

type Filter = "all" | "unsent" | "unopened" | "unanswered" | "yes" | "no" | "revoked";
const filters: { key: Filter; label: string; test: (item: EventInvitation) => boolean }[] = [
  { key: "all", label: "Semua", test: () => true },
  { key: "unsent", label: "Belum dikirim", test: item => item.active && !item.last_sent_at },
  { key: "unopened", label: "Belum dibuka", test: item => item.active && !item.first_opened_at },
  { key: "unanswered", label: "Belum menjawab", test: item => item.active && !item.rsvp },
  { key: "yes", label: "Hadir", test: item => item.rsvp?.attendance === "yes" },
  { key: "no", label: "Tidak hadir", test: item => item.rsvp?.attendance === "no" },
  { key: "revoked", label: "Dicabut", test: item => !item.active },
];
type Queue = { kind: MessageKind; ids: string[]; index: number };
type Tone = "draft" | "wait" | "info" | "ok" | "no" | "muted";
/** Where a guest stands, in one word: the furthest step reached. */
function statusOf(item: EventInvitation, migrated: boolean): { label: string; tone: Tone } {
  if (!item.active) return { label: "Dicabut", tone: "muted" };
  if (item.rsvp) return item.rsvp.attendance === "yes" ? { label: "Hadir", tone: "ok" } : { label: "Tidak hadir", tone: "no" };
  if (!migrated) return { label: "Belum menjawab", tone: "wait" };
  if (item.first_opened_at) return { label: "Dibuka", tone: "info" };
  if (item.last_sent_at) return { label: "Terkirim", tone: "wait" };
  return { label: "Belum dikirim", tone: "draft" };
}
const PAGE = 100;
type Panel = { kind: "add" } | { kind: "detail"; id: string } | { kind: "edit"; id: string } | { kind: "link" } | { kind: "queue" };
const closeMenus = (target: EventTarget | null) => document.querySelectorAll<HTMLDetailsElement>("details[data-card-menu][open]").forEach(menu => { if (!(target instanceof Node && menu.contains(target))) menu.open = false; });

/**
 * Guest list, import, WhatsApp sending, and opened/answered status for one event.
 * `origin`: the public address personal links are built on (shareUrl), never the admin's own.
 * `publicLink`: the general link and its QR, opened from the tools.
 */
export function InvitationManager({ event, initial, migrated, origin = "", publicLink }: { event: EventRecord; initial: EventInvitation[]; migrated: boolean; origin?: string; publicLink?: ReactNode }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<Panel | null>(null);
  const [queue, setQueue] = useState<Queue | null>(null);
  const base = adminApi(event.id, "invitations");
  const linkOf = (item: EventInvitation) => invitationLink(origin, event, item);
  const textOf = (kind: MessageKind, item: EventInvitation) => invitationMessage(kind, event, item, linkOf(item));

  const counts = useMemo(() => Object.fromEntries(filters.map(f => [f.key, items.filter(f.test).length])) as Record<Filter, number>, [items]);
  const shown = items.filter(filters.find(f => f.key === filter)!.test);
  const term = query.trim().toLowerCase();
  // A number is searched only when the search is a number (4 digits or more, spaces and + allowed).
  const digits = /^[\d\s+()-]+$/.test(term) ? term.replace(/\D/g, "").replace(/^0/, "") : "";
  const visible = term ? shown.filter(item => item.name.toLowerCase().includes(term) || (digits.length >= 4 && (item.phone ?? "").includes(digits))) : shown;
  const rows = visible.slice(0, limit);
  const active = visible.filter(item => item.active);
  const unanswered = active.filter(item => !item.rsvp);
  const picked = items.filter(item => selected.has(item.id));
  const pickedActive = picked.filter(item => item.active);
  const pickedUnanswered = pickedActive.filter(item => !item.rsvp);
  const allPicked = rows.length > 0 && rows.every(item => selected.has(item.id));

  const merge = (changed: EventInvitation[]) => setItems(current => current.map(item => changed.find(row => row.id === item.id) ?? item));
  const say = (text: string) => { setMessage(text); setError(""); };
  const refine = (next: { filter?: Filter; query?: string }) => {
    if (next.filter !== undefined) setFilter(next.filter);
    if (next.query !== undefined) setQuery(next.query);
    setLimit(PAGE); setSelected(new Set());
  };
  const toggle = (id: string) => setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  async function run<T>(work: () => Promise<T>, done?: (result: T) => void) {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try { done?.(await work()); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function markSent(ids: string[]) {
    if (!migrated || !ids.length) return;
    try { const result = await adminRequest<EventInvitation[]>(`${base}/sent`, { method: "POST", body: JSON.stringify({ ids }) }); if (result.data) merge(result.data); }
    catch (err) { setError(errorMessage(err)); }
  }
  async function patch(item: EventInvitation, body: object, done: string, after?: () => void) {
    await run(() => adminRequest<EventInvitation>(`${base}/${item.id}`, { method: "PATCH", body: JSON.stringify(body) }), result => { if (result.data) merge([result.data]); say(done); after?.(); });
  }
  async function copyLinks(list: EventInvitation[]) {
    try {
      await navigator.clipboard.writeText(list.length === 1 ? linkOf(list[0]) : list.map(item => `${item.name}\t${linkOf(item)}`).join("\n"));
      say(list.length === 1 ? `Tautan ${list[0].name} disalin.` : `${list.length} tautan disalin (nama dan tautan, dipisah tab; bisa ditempel ke Excel).`);
    } catch { setError("Tautan tidak dapat disalin otomatis. Periksa izin clipboard browser."); }
  }
  function startQueue(kind: MessageKind, list: EventInvitation[]) {
    if (!list.length) return;
    setQueue({ kind, ids: list.map(item => item.id), index: 0 }); setSheet({ kind: "queue" });
  }
  function revoke(item: EventInvitation) {
    if (window.confirm("Cabut tautan ini? Tamu tidak dapat membuka halaman atau memperbarui RSVP melalui tautan lama.")) void patch(item, { action: "revoke" }, "Tautan dicabut.");
  }
  function rotate(item: EventInvitation) {
    if (window.confirm("Terbitkan tautan baru? Tautan lama langsung tidak berlaku; RSVP tersimpan tetap ada.")) void patch(item, { action: "rotate" }, "Tautan baru diterbitkan.");
  }
  const sendKind = (item: EventInvitation): MessageKind => item.last_sent_at && !item.rsvp ? "reminder" : "invite";

  // A menu closes on a tap elsewhere or on Escape, like the one on Beranda.
  useEffect(() => {
    const onClick = (e: MouseEvent) => closeMenus(e.target);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeMenus(null); };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); };
  }, []);

  const opened = sheet && (sheet.kind === "detail" || sheet.kind === "edit") ? items.find(item => item.id === sheet.id) : undefined;
  const closeSheet = () => { setSheet(null); setQueue(null); };
  const current = queue ? items.find(item => item.id === queue.ids[queue.index]) : undefined;
  const advance = () => setQueue(q => q && q.index + 1 < q.ids.length ? { ...q, index: q.index + 1 } : q && { ...q, index: q.ids.length });
  const tiles = filters.filter(f => (migrated || !["unsent", "unopened"].includes(f.key)) && (f.key !== "revoked" || counts.revoked > 0 || filter === "revoked"));

  return <div className={g.page}>
    {!migrated && <Notice tone="warning">Nomor WA, jumlah pendamping, impor massal, dan status terkirim/dibuka menunggu migrasi <code>202610200003_guest_operations.sql</code>. Sampai migrasi diterapkan, Anda tetap bisa menambah tamu satu per satu dan menyalin tautannya.</Notice>}
    {event.invitation_mode !== "personal" && <Notice>Mode acara masih tautan umum. Ubah ke “Tautan per tamu” di editor dan simpan agar tautan individual dapat dibuka.</Notice>}

    <div className={g.tools}>
      <label className={g.search}><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={change => refine({ query: change.target.value })} placeholder="Cari nama atau nomor" aria-label="Cari tamu" /></label>
      <div className={g.toolButtons}>
        {publicLink && <button type="button" className={g.ghost} onClick={() => setSheet({ kind: "link" })}><QrCode size={17} aria-hidden="true" /><span>Tautan umum &amp; QR</span></button>}
        {active.length > 0 && <details className={g.menu} data-card-menu>
          <summary className={g.ghost}><Send size={17} aria-hidden="true" /><span>Kirim ke banyak</span><ChevronDown size={16} aria-hidden="true" /></summary>
          <div className={`${g.menuList} ${g.menuWide}`} role="group" aria-label="Kirim ke banyak tamu">
            <button type="button" onClick={() => { closeMenus(null); startQueue("invite", active); }}><MessageCircle size={16} aria-hidden="true" /> Kirim undangan via WhatsApp ({active.length})</button>
            {unanswered.length > 0 && <button type="button" onClick={() => { closeMenus(null); startQueue("reminder", unanswered); }}><Send size={16} aria-hidden="true" /> Kirim pengingat ({unanswered.length} belum menjawab)</button>}
            <button type="button" onClick={() => { closeMenus(null); void copyLinks(active); }}><Copy size={16} aria-hidden="true" /> Salin {active.length} tautan</button>
          </div>
        </details>}
        <button type="button" className={g.primary} disabled={busy || items.length >= 1000} onClick={() => setSheet({ kind: "add" })}><UserPlus size={18} aria-hidden="true" /> Tambah tamu</button>
      </div>
    </div>

    {items.length > 0 && <nav className={g.tiles} aria-label="Saring tamu">
      {tiles.map(f => <button key={f.key} type="button" aria-pressed={filter === f.key} data-key={f.key} onClick={() => refine({ filter: f.key })}><b>{counts[f.key]}</b> {f.label}</button>)}
    </nav>}

    {error && <Notice tone="error" role="alert">{error}</Notice>}
    {message && <p role="status" className={g.message}>{message}</p>}

    {visible.length === 0 ? <div className={g.empty}>
      <p>{items.length ? term ? "Tidak ada tamu yang cocok dengan pencarian." : "Tidak ada tamu untuk saringan ini." : "Belum ada tamu. Tambahkan satu per satu atau tempel daftar dari Excel."}</p>
      {!items.length && <button type="button" className={g.primary} onClick={() => setSheet({ kind: "add" })}><UserPlus size={18} aria-hidden="true" /> Tambah tamu pertama</button>}
      {!!items.length && term && <button type="button" className={g.ghost} onClick={() => refine({ query: "" })}>Hapus pencarian</button>}
    </div>
      : <div className={g.table}>
        <div className={g.tableHead} aria-hidden="true">
          <span />
          <span>Tamu</span><span>Status</span><span />
        </div>
        <label className={g.pickAll}><input type="checkbox" checked={allPicked} onChange={() => setSelected(allPicked ? new Set() : new Set(rows.map(item => item.id)))} /> <span className="sr-only">Pilih semua tamu yang tampil</span></label>
        <ul className={g.rows} aria-label="Daftar tamu">{rows.map(item => {
          const status = statusOf(item, migrated);
          return <li key={item.id} className={g.row} data-off={!item.active || undefined} data-picked={selected.has(item.id) || undefined}>
            <label className={g.pick}><input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} /><span className="sr-only">Pilih {item.name}</span></label>
            <div className={g.main}>
              <button type="button" className={g.name} onClick={() => setSheet({ kind: "detail", id: item.id })} aria-label={`Lihat ${item.name}`}><strong>{item.name}</strong></button>
              <p className={g.meta}>
                <span className={g.pill} data-tone={status.tone} data-phone>{status.label}</span>
                <span>{item.phone ? localPhone(item.phone) : migrated ? "Tanpa nomor WA" : "Tautan pribadi"}</span>
                {migrated && item.party_size_max > 1 && <span>+{item.party_size_max - 1} pendamping</span>}
              </p>
            </div>
            <span className={g.pill} data-tone={status.tone} data-wide>{status.label}</span>
            <div className={g.actions}>
              {item.active && <a className={g.wa} href={whatsappUrl(item.phone, textOf(sendKind(item), item))} target="_blank" rel="noopener noreferrer" onClick={() => void markSent([item.id])}>
                <MessageCircle size={16} aria-hidden="true" /><span className={g.waText}>{sendKind(item) === "reminder" ? "Ingatkan" : "Kirim WA"}</span><span className="sr-only"> ke {item.name} (tab baru)</span>
              </a>}
              <details className={g.menu} data-card-menu>
                <summary className={g.more} aria-label={`Aksi lain untuk ${item.name}`}><MoreHorizontal size={18} aria-hidden="true" /></summary>
                <div className={g.menuList} role="group" aria-label={`Aksi lain untuk ${item.name}`}>
                  <button type="button" disabled={busy} onClick={() => { closeMenus(null); setSheet({ kind: "edit", id: item.id }); }}><Pencil size={16} aria-hidden="true" /> Ubah data<span className="sr-only"> {item.name}</span></button>
                  {item.active && <button type="button" onClick={() => { closeMenus(null); void copyLinks([item]); }}><Link2 size={16} aria-hidden="true" /> Salin tautan</button>}
                  <button type="button" disabled={busy} onClick={() => { closeMenus(null); rotate(item); }}><RefreshCw size={16} aria-hidden="true" /> Tautan baru</button>
                  {item.active && <button type="button" className={g.danger} disabled={busy} onClick={() => { closeMenus(null); revoke(item); }}><Ban size={16} aria-hidden="true" /> Cabut tautan</button>}
                </div>
              </details>
            </div>
          </li>;
        })}</ul>
      </div>}
    {visible.length > rows.length && <button type="button" className={g.more100} onClick={() => setLimit(n => n + PAGE)}>Tampilkan {Math.min(PAGE, visible.length - rows.length)} tamu lagi <span>· {visible.length - rows.length} belum tampil</span></button>}

    <p className={g.note}><ShieldAlert size={15} aria-hidden="true" /> Tautan pribadi bukan bukti identitas: siapa pun yang memegangnya dapat membuka undangan dan mengubah RSVP. Kirim satu per satu, jangan sebar daftar tautan di grup.</p>

    {picked.length > 0 && <div className={g.bulkBar} role="region" aria-label="Aksi untuk tamu terpilih">
      <strong>{picked.length} dipilih</strong>
      <div className={g.bulkActions}>
        {pickedActive.length > 0 && <button type="button" onClick={() => startQueue("invite", pickedActive)}><MessageCircle size={16} aria-hidden="true" /> Kirim undangan</button>}
        {pickedUnanswered.length > 0 && <button type="button" onClick={() => startQueue("reminder", pickedUnanswered)}><Send size={16} aria-hidden="true" /> Kirim pengingat</button>}
        {pickedActive.length > 0 && <button type="button" onClick={() => void copyLinks(pickedActive)}><Copy size={16} aria-hidden="true" /> Salin tautan</button>}
        <button type="button" className={g.bulkClose} onClick={() => setSelected(new Set())} aria-label="Batalkan pilihan"><X size={18} aria-hidden="true" /></button>
      </div>
    </div>}

    {sheet?.kind === "add" && <Sheet title="Tambah tamu" onClose={closeSheet}>
      <AddGuests migrated={migrated} existing={items} disabled={busy || items.length >= 1000} remaining={1000 - items.length}
        onAdd={(body, after) => run(() => adminRequest<EventInvitation>(base, { method: "POST", body: JSON.stringify(body) }), result => { if (result.data) setItems(list => [...list, result.data!]); say(`Undangan untuk ${body.name} dibuat.`); after(); })}
        onImport={(list, after) => run(() => adminRequest<EventInvitation[]>(base, { method: "POST", body: JSON.stringify({ rows: list }) }), result => { setItems(all => [...all, ...(result.data ?? [])]); say(`${result.data?.length ?? 0} tamu diimpor.`); after(); })}
        onDone={closeSheet} />
    </Sheet>}

    {sheet?.kind === "detail" && opened && <Sheet title={opened.name} onClose={closeSheet}>
      <GuestDetail item={opened} migrated={migrated} link={linkOf(opened)} busy={busy} waHref={whatsappUrl(opened.phone, textOf(sendKind(opened), opened))} waLabel={sendKind(opened) === "reminder" ? "Ingatkan via WhatsApp" : "Kirim undangan via WhatsApp"}
        onSent={() => void markSent([opened.id])} onCopy={() => void copyLinks([opened])} onEdit={() => setSheet({ kind: "edit", id: opened.id })} onRotate={() => rotate(opened)} onRevoke={() => revoke(opened)} />
    </Sheet>}

    {sheet?.kind === "edit" && opened && <Sheet title={`Ubah ${opened.name}`} onClose={closeSheet}>
      <EditGuest item={opened} migrated={migrated} disabled={busy} onCancel={() => setSheet({ kind: "detail", id: opened.id })}
        onSave={body => patch(opened, migrated ? { action: "update", ...body } : { action: "rename", name: body.name }, "Data tamu diperbarui.", () => setSheet({ kind: "detail", id: opened.id }))} />
    </Sheet>}

    {sheet?.kind === "link" && publicLink && <Sheet title="Tautan umum & QR" onClose={closeSheet}>{publicLink}</Sheet>}

    {sheet?.kind === "queue" && queue && <Sheet title={queue.kind === "invite" ? "Kirim undangan" : "Kirim pengingat"} onClose={closeSheet}>
      <div className={g.queue} role="region" aria-label="Kirim WhatsApp berurutan">
        {current ? <>
          <p className={g.queueStep}>{queue.index + 1} dari {queue.ids.length}</p>
          <div className={g.progress} aria-hidden="true"><span style={{ width: `${(queue.index / queue.ids.length) * 100}%` }} /></div>
          <p className={g.queueName}><strong>{current.name}</strong><span>{current.phone ? localPhone(current.phone) : "Tanpa nomor: pilih kontaknya di WhatsApp"}</span></p>
          <a className={g.primary} href={whatsappUrl(current.phone, textOf(queue.kind, current))} target="_blank" rel="noopener noreferrer" onClick={() => { void markSent([current.id]); advance(); }}><MessageCircle size={18} aria-hidden="true" /> Buka WhatsApp<span className="sr-only"> (tab baru)</span></a>
          <div className={g.queueMore}>
            <button type="button" className={g.ghost} onClick={advance}>Lewati</button>
            <button type="button" className={g.ghost} onClick={closeSheet}>Selesai</button>
          </div>
          <p className={g.hint}>Setiap klik membuka obrolan dengan pesan terisi. Tekan Kirim di WhatsApp, lalu kembali ke sini untuk tamu berikutnya.</p>
        </> : <>
          <p className={g.queueName}><strong>Selesai</strong><span>Semua {queue.ids.length} tamu sudah dilewati.</span></p>
          <button type="button" className={g.primary} onClick={closeSheet}>Tutup</button>
        </>}
      </div>
    </Sheet>}
  </div>;
}

/** One guest: where they stand step by step, their details, and what can be done. */
function GuestDetail({ item, migrated, link, busy, waHref, waLabel, onSent, onCopy, onEdit, onRotate, onRevoke }: {
  item: EventInvitation; migrated: boolean; link: string; busy: boolean; waHref: string; waLabel: string;
  onSent: () => void; onCopy: () => void; onEdit: () => void; onRotate: () => void; onRevoke: () => void;
}) {
  const steps = [
    ...(migrated ? [
      { label: "Dikirim", done: !!item.last_sent_at, text: item.last_sent_at ? `${formatDateTime(item.last_sent_at)}${item.send_count > 1 ? ` · ${item.send_count}×` : ""}` : "Belum dikirim" },
      { label: "Dibuka", done: !!item.first_opened_at, text: item.first_opened_at ? `Dibuka ${item.open_count}× · terakhir ${formatDateTime(item.last_opened_at ?? item.first_opened_at)}` : "Belum dibuka" },
    ] : []),
    { label: "Jawaban", done: !!item.rsvp, text: item.rsvp ? item.rsvp.attendance === "yes" ? "Hadir" : "Tidak hadir" : "Belum menjawab" },
  ];
  return <div className={g.detail}>
    {!item.active && <Notice tone="warning">Tautan tamu ini sudah dicabut. Terbitkan tautan baru bila tamu masih diundang.</Notice>}
    <ol className={g.steps} aria-label="Perjalanan undangan">
      {steps.map(step => <li key={step.label} data-done={step.done || undefined}><span className={g.dot} aria-hidden="true" /><strong>{step.label}</strong><span>{step.text}</span></li>)}
    </ol>
    <dl className={g.facts}>
      {migrated && <div><dt>Nomor WA</dt><dd>{item.phone ? localPhone(item.phone) : "Belum diisi"}</dd></div>}
      {migrated && <div><dt>Pendamping</dt><dd>{item.party_size_max > 1 ? `${item.party_size_max - 1} orang` : "Tanpa pendamping"}</dd></div>}
      <div><dt>Tautan pribadi</dt><dd className={g.linkText} title={link}>{link}</dd></div>
    </dl>
    {item.active && <a className={g.primary} href={waHref} target="_blank" rel="noopener noreferrer" onClick={onSent}><MessageCircle size={18} aria-hidden="true" /> {waLabel}<span className="sr-only"> (tab baru)</span></a>}
    <div className={g.detailActions}>
      <button type="button" className={g.ghost} onClick={onEdit} disabled={busy}><Pencil size={16} aria-hidden="true" /> Ubah data</button>
      {item.active && <button type="button" className={g.ghost} onClick={onCopy}><Link2 size={16} aria-hidden="true" /> Salin tautan</button>}
    </div>
    <div className={g.detailDanger}>
      <button type="button" onClick={onRotate} disabled={busy}><RefreshCw size={15} aria-hidden="true" /> Terbitkan tautan baru</button>
      {item.active && <button type="button" className={g.danger} onClick={onRevoke} disabled={busy}><Ban size={15} aria-hidden="true" /> Cabut tautan</button>}
    </div>
  </div>;
}

type GuestBody = { name: string; phone: string | null; party_size_max: number };
type Values = { name: string; phone: string; companions: number };
const phoneProblem = (phone: string) => phone.trim() && !parseContactPhone(phone) ? "Gunakan nomor HP Indonesia, misalnya 0812 3456 7890." : "";
function toBody(values: Values): GuestBody {
  const phone = values.phone.trim() ? parseContactPhone(values.phone) : null;
  return { name: values.name.trim(), phone: phone?.international ?? null, party_size_max: values.companions + 1 };
}

/** Name, number and companions, each with a visible label and a hint; the number is checked when the field is left. */
function GuestFields({ prefix, values, set, migrated, phoneError, onPhoneBlur, nameRef }: { prefix: string; values: Values; set: (patch: Partial<Values>) => void; migrated: boolean; phoneError: string; onPhoneBlur: () => void; nameRef?: Ref<HTMLInputElement> }) {
  return <div className={s.fields}>
    <Field name={`${prefix}-name`} label="Nama sapaan" hint="Muncul di undangan, misalnya “Ibu Sari Wulandari”. Wajib diisi.">
      <input ref={nameRef} id={`${prefix}-name`} className="input" value={values.name} onChange={e => set({ name: e.target.value })} maxLength={150} required aria-describedby={`${prefix}-name-hint`} autoComplete="off" />
    </Field>
    {migrated && <Field name={`${prefix}-phone`} label="Nomor WA (opsional)" hint="Untuk tombol Kirim WA. Boleh dikosongkan." error={phoneError}>
      <input id={`${prefix}-phone`} className="input" inputMode="tel" value={values.phone} onChange={e => set({ phone: e.target.value })} onBlur={onPhoneBlur} placeholder="0812 3456 7890" aria-invalid={!!phoneError} aria-describedby={phoneError ? `${prefix}-phone-error` : `${prefix}-phone-hint`} autoComplete="off" />
    </Field>}
    {migrated && <div className="field">
      <span className={s.fieldLabel} id={`${prefix}-companions-label`}>Pendamping</span>
      <div className={s.stepper} role="group" aria-labelledby={`${prefix}-companions-label`}>
        <button type="button" onClick={() => set({ companions: Math.max(0, values.companions - 1) })} disabled={values.companions === 0} aria-label="Kurangi pendamping"><Minus size={18} aria-hidden="true" /></button>
        <output aria-live="polite">{values.companions === 0 ? "Tanpa pendamping" : `${values.companions} orang`}</output>
        <button type="button" onClick={() => set({ companions: Math.min(MAX_COMPANIONS, values.companions + 1) })} disabled={values.companions >= MAX_COMPANIONS} aria-label="Tambah pendamping"><Plus size={18} aria-hidden="true" /></button>
      </div>
      <p className="field-hint">Orang yang boleh dibawa tamu ini, selain dirinya.</p>
    </div>}
  </div>;
}

/** "Tambah tamu": one guest, or many pasted from a spreadsheet, on two tabs. */
function AddGuests({ migrated, existing, disabled, remaining, onAdd, onImport, onDone }: {
  migrated: boolean; existing: EventInvitation[]; disabled: boolean; remaining: number;
  onAdd: (body: GuestBody, after: () => void) => void; onImport: (rows: GuestBody[], after: () => void) => void; onDone: () => void;
}) {
  const [tab, setTab] = useState<"one" | "many">("one");
  return <>
    {migrated && <div className={s.segment} role="tablist" aria-label="Cara menambah">
      <button type="button" role="tab" aria-selected={tab === "one"} onClick={() => setTab("one")}><UserPlus size={16} aria-hidden="true" /> Satu tamu</button>
      <button type="button" role="tab" aria-selected={tab === "many"} onClick={() => setTab("many")}><FileUp size={16} aria-hidden="true" /> Banyak dari Excel</button>
    </div>}
    {tab === "one" || !migrated
      ? <AddGuest disabled={disabled} migrated={migrated} onAdd={onAdd} onDone={onDone} />
      : <ImportGuests existing={existing} disabled={disabled} remaining={remaining} onImport={(rows, reset) => onImport(rows, () => { reset(); onDone(); })} />}
  </>;
}

function AddGuest({ disabled, migrated, onAdd, onDone }: { disabled: boolean; migrated: boolean; onAdd: (body: GuestBody, after: () => void) => void; onDone: () => void }) {
  const empty: Values = { name: "", phone: "", companions: 0 };
  const [values, setValues] = useState(empty);
  const [phoneError, setPhoneError] = useState("");
  const again = useRef(false);
  const name = useRef<HTMLInputElement>(null);
  function submit(e: FormEvent) {
    e.preventDefault();
    const problem = phoneProblem(values.phone);
    if (problem) { setPhoneError(problem); return; }
    const body = toBody(values);
    if (!body.name) return;
    const more = again.current;
    onAdd(body, () => { if (more) { setValues(empty); name.current?.focus(); } else onDone(); });
  }
  return <form onSubmit={submit} className={s.form} aria-label="Tambah satu tamu">
    <GuestFields prefix="add" values={values} set={patch => { setValues(v => ({ ...v, ...patch })); setPhoneError(""); }} migrated={migrated} phoneError={phoneError} onPhoneBlur={() => setPhoneError(phoneProblem(values.phone))} nameRef={name} />
    <div className={s.formActions}>
      <Button type="submit" disabled={disabled || !values.name.trim()} onClick={() => { again.current = false; }}>Simpan</Button>
      <Button type="submit" variant="secondary" disabled={disabled || !values.name.trim()} onClick={() => { again.current = true; }}>Simpan dan tambah lagi</Button>
    </div>
  </form>;
}

function EditGuest({ item, migrated, disabled, onCancel, onSave }: { item: EventInvitation; migrated: boolean; disabled: boolean; onCancel: () => void; onSave: (body: GuestBody) => void }) {
  const [values, setValues] = useState<Values>({ name: item.name, phone: localPhone(item.phone), companions: item.party_size_max - 1 });
  const [phoneError, setPhoneError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const problem = phoneProblem(values.phone);
    if (problem) { setPhoneError(problem); return; }
    const body = toBody(values);
    if (body.name) onSave(body);
  }
  return <form onSubmit={submit} className={s.form} aria-label={`Ubah ${item.name}`}>
    <GuestFields prefix={`edit-${item.id}`} values={values} set={patch => { setValues(v => ({ ...v, ...patch })); setPhoneError(""); }} migrated={migrated} phoneError={phoneError} onPhoneBlur={() => setPhoneError(phoneProblem(values.phone))} />
    <div className={s.formActions}><Button type="submit" disabled={disabled || !values.name.trim()}>Simpan</Button><Button type="button" variant="quiet" onClick={onCancel}>Batal</Button></div>
  </form>;
}

function ImportGuests({ existing, disabled, remaining, onImport }: { existing: EventInvitation[]; disabled: boolean; remaining: number; onImport: (rows: GuestBody[], reset: () => void) => void }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ParsedGuest[] | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const check = (value: string) => setRows(value.trim() ? parseGuestList(value, existing) : null);
  async function readFile(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    if (!chosen) return;
    const content = await chosen.text();
    setText(content); check(content);
  }
  const ready = (rows ?? []).filter(row => !row.errors.length && !(skipDuplicates && row.duplicate));
  const bad = (rows ?? []).filter(row => row.errors.length).length;
  const duplicates = (rows ?? []).filter(row => !row.errors.length && row.duplicate).length;
  const limit = Math.min(MAX_IMPORT, remaining);
  return <div className={s.form}>
    <ol className={g.howto}>
      <li>Di Excel atau Google Sheets, blok kolom <strong>Nama</strong>, <strong>Nomor WA</strong>, dan <strong>Pendamping</strong> (0–{MAX_COMPANIONS}), lalu salin.</li>
      <li>Tempel di kotak di bawah. Baris judul kolom boleh ikut.</li>
      <li>Periksa hasilnya, lalu tekan Impor. Maksimal {MAX_IMPORT} baris sekali impor.</li>
    </ol>
    <Field name="import-text" label="Tempel daftar tamu"><textarea id="import-text" className="textarea" rows={6} value={text} onChange={e => { setText(e.target.value); check(e.target.value); }} placeholder={"Nama\tNomor WA\tPendamping\nIbu Sari Wulandari\t0812 3456 7890\t1\nBapak Budi Santoso\t0813 1111 2222\t0"} /></Field>
    <div className={g.fileRow}>
      <input ref={file} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" id="import-file" onChange={e => void readFile(e.currentTarget)} />
      <button type="button" className={g.ghost} onClick={() => file.current?.click()}><FileUp size={16} aria-hidden="true" /> Atau pilih berkas CSV</button>
      <span className={g.hint}>Dari Excel: Simpan sebagai → CSV (UTF-8).</span>
    </div>
    {rows && <>
      <p role="status" className={g.importSummary}><strong>{ready.length}</strong> siap diimpor{bad ? ` · ${bad} baris perlu diperbaiki` : ""}{duplicates ? ` · ${duplicates} kemungkinan duplikat` : ""}</p>
      {duplicates > 0 && <label className={styles.inlineCheck}><input type="checkbox" checked={skipDuplicates} onChange={e => setSkipDuplicates(e.target.checked)} /> Lewati kemungkinan duplikat</label>}
      <div className={styles.importTableWrap}><table className={styles.importTable}>
        <thead><tr><th scope="col">Baris</th><th scope="col">Nama</th><th scope="col">Nomor WA</th><th scope="col">Pendamping</th><th scope="col">Status</th></tr></thead>
        <tbody>{rows.slice(0, 200).map(row => <tr key={row.line} className={row.errors.length ? styles.rowBad : row.duplicate ? styles.rowWarn : undefined}>
          <td>{row.line}</td><td>{row.name || "—"}</td><td>{localPhone(row.phone) || "—"}</td><td>{row.party_size_max - 1}</td>
          <td>{row.errors.length ? row.errors.join(" ") : row.duplicate ?? "Siap"}</td>
        </tr>)}</tbody>
      </table></div>
      {rows.length > 200 && <p className={g.hint}>Menampilkan 200 baris pertama dari {rows.length}.</p>}
      {ready.length > limit && <Notice tone="warning">Hanya {limit} tamu yang dapat diimpor sekarang (maksimal {MAX_IMPORT} per impor, 1000 per acara).</Notice>}
      <Button type="button" disabled={disabled || !ready.length || ready.length > limit} onClick={() => onImport(ready.map(({ name, phone, party_size_max }) => ({ name, phone, party_size_max })), () => { setText(""); setRows(null); })}>Impor {ready.length} tamu</Button>
    </>}
  </div>;
}
