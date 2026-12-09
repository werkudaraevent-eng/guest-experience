"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy, MessageCircle, Plus } from "lucide-react";
import { Notice } from "@/components/ui";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { adminApi, adminEventPath } from "@/lib/routes";
import { invitationLink, invitationMessage, whatsappUrl } from "@/lib/invitation-messages";
import { parseContactPhone } from "@/lib/contact-phone";
import { localPhone } from "@/lib/guest-import";
import type { EventInvitation } from "@/lib/server/invitations";
import type { EventRecord } from "@/lib/types";
import styles from "@/components/admin/admin.module.css";

type Loaded = { invitations: EventInvitation[]; migrated: boolean };

/** One word for where a guest stands, in the order a host cares about. */
export function guestState(item: EventInvitation) {
  if (item.rsvp) return "Sudah menjawab";
  if (item.first_opened_at) return "Sudah dibuka";
  if (item.last_sent_at) return "Terkirim";
  return "Belum dikirim";
}

/**
 * The guest list inside the event editor (7 Dec 2026), made small on purpose: type a name and a
 * WhatsApp number, then send or copy that guest's own link. Nothing else to learn. Excel import,
 * editing and the rest stay on the full Daftar tamu page, one link away.
 *
 * A personal link opens only on a published event whose saved mode is "personal"; until then the
 * guest page answers "not found", so the list says so instead of handing out links that fail.
 */
export function InlineGuests({ event, origin }: { event: EventRecord; origin: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const base = adminApi(event.id, "invitations");
  useEffect(() => {
    let live = true;
    adminRequest<Loaded>(base)
      .then(result => { if (live && result.data) setData(result.data); })
      .catch(cause => { if (live) setError(errorMessage(cause)); });
    return () => { live = false; };
  }, [base]);

  const ready = event.status === "published";
  const phoneBad = phone.trim() !== "" && !parseContactPhone(phone);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || phoneBad) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const body = { rows: [{ name: name.trim(), phone: parseContactPhone(phone)?.international ?? null, party_size_max: 1 }] };
      await adminRequest(base, { method: "POST", body: JSON.stringify(body) });
      const fresh = await adminRequest<Loaded>(base);
      if (fresh.data) setData(fresh.data);
      setName(""); setPhone(""); setMessage(`${name.trim()} ditambahkan.`);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function sent(item: EventInvitation) {
    try {
      const result = await adminRequest<EventInvitation[]>(`${base}/sent`, { method: "POST", body: JSON.stringify({ ids: [item.id] }) });
      const updated = result.data?.[0];
      if (updated) setData(current => current && { ...current, invitations: current.invitations.map(row => row.id === updated.id ? { ...row, ...updated } : row) });
    } catch { /* The WhatsApp tab already opened; the status is a convenience. */ }
  }

  async function copy(item: EventInvitation) {
    try { await navigator.clipboard.writeText(invitationLink(origin, event, item)); setError(""); setMessage(`Tautan ${item.name} disalin.`); }
    catch { setError("Tautan tidak dapat disalin otomatis. Periksa izin clipboard browser."); }
  }

  if (error && !data) return <Notice tone="error" role="alert">{error}</Notice>;
  if (!data) return <p className="field-hint" role="status">Memuat daftar tamu…</p>;
  const list = data.invitations;
  return <section className={styles.inlineGuests} aria-labelledby="inline-guests-title">
    <h3 id="inline-guests-title">Tamu yang diundang</h3>
    {!ready && <Notice tone="warning" role="status">Acara ini belum terbit, jadi tautan tamu belum bisa dibuka (tamu melihat “tidak ditemukan”). Terbitkan acaranya dulu, baru kirim tautannya.</Notice>}
    <form className={styles.inlineGuestAdd} onSubmit={add} aria-label="Tambah tamu">
      <label>Nama tamu<input value={name} maxLength={150} placeholder="Pak Budi" disabled={busy} onChange={e => setName(e.target.value)} /></label>
      <label>Nomor WhatsApp<input value={phone} inputMode="tel" maxLength={30} placeholder="0812 3456 7890" disabled={busy} aria-invalid={phoneBad} onChange={e => setPhone(e.target.value)} /></label>
      <button type="submit" className={styles.inlineGuestPlus} disabled={busy || !name.trim() || phoneBad}><Plus size={16} aria-hidden="true" /> Tambah</button>
    </form>
    {phoneBad && <p className="field-hint" role="alert">Nomor belum benar. Contoh: 0812 3456 7890.</p>}
    {error && <Notice tone="error" role="alert">{error}</Notice>}
    {message && <p role="status" className="field-hint">{message}</p>}
    {list.length === 0 ? <p className="field-hint">Belum ada tamu. Isi nama dan nomor di atas, lalu tekan Tambah.</p>
      : <ul className={styles.inlineGuestList} aria-label="Tamu yang diundang">
        {list.map(item => <li key={item.id}>
          <div><strong>{item.name}</strong><small>{item.phone ? localPhone(item.phone) : "Tanpa nomor WA"} · {guestState(item)}</small></div>
          <div className={styles.inlineGuestActions}>
            <a href={whatsappUrl(item.phone, invitationMessage(item.last_sent_at ? "reminder" : "invite", event, item, invitationLink(origin, event, item)))} target="_blank" rel="noopener noreferrer" onClick={() => void sent(item)}><MessageCircle size={16} aria-hidden="true" /> Kirim WhatsApp<span className="sr-only"> ke {item.name} (tab baru)</span></a>
            <button type="button" onClick={() => void copy(item)}><Copy size={16} aria-hidden="true" /> Salin tautan<span className="sr-only"> {item.name}</span></button>
          </div>
        </li>)}
      </ul>}
    <a className="field-hint" href={adminEventPath(event, "invitations")}>Impor dari Excel, ubah data, atau hapus tamu: buka Daftar tamu lengkap</a>
  </section>;
}
