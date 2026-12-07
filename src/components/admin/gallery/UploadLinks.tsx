"use client";

import { useState } from "react";
import { Copy, Link2, Plus, Power, Trash2 } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { adminApi } from "@/lib/routes";
import { linkProblem, uploadPagePath, type UploadLink } from "@/lib/gallery-links";
import type { EventRecord } from "@/lib/types";
import styles from "@/components/admin/admin.module.css";

const when = (iso: string | null) => iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : null;

/** Per-event upload links for the committee or photographers, plus whether guests see the gallery at all. */
export function UploadLinks({ event, initial, migrated, guestsSee }: { event: EventRecord; initial: UploadLink[]; migrated: boolean; guestsSee: boolean }) {
  const [links, setLinks] = useState(initial);
  const [see, setSee] = useState(guestsSee);
  const [label, setLabel] = useState("");
  const [until, setUntil] = useState("");
  const [max, setMax] = useState("");
  const [auto, setAuto] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const linksApi = adminApi(event.id, "gallery-links");

  if (!migrated) return <Notice tone="warning">Tautan unggah menunggu migrasi <code>202612080002_gallery_upload_links.sql</code>.</Notice>;

  async function run(task: () => Promise<void>) {
    setBusy(true); setError(""); setMessage("");
    try { await task(); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  const create = () => run(async () => {
    const result = await adminRequest<UploadLink>(linksApi, { method: "POST", body: JSON.stringify({ label, starts_at: null, expires_at: until ? new Date(until).toISOString() : null, max_photos: max ? Number(max) : null, auto_publish: auto }) });
    setLinks(list => [result.data!, ...list]); setLabel(""); setUntil(""); setMax(""); setAuto(false); setMessage("Tautan dibuat. Salin dan kirim ke orangnya.");
  });
  const patch = (link: UploadLink, body: Partial<UploadLink>) => run(async () => {
    const result = await adminRequest<UploadLink>(`${linksApi}/${link.id}`, { method: "PATCH", body: JSON.stringify(body) });
    setLinks(list => list.map(item => item.id === link.id ? result.data! : item));
  });
  const remove = (link: UploadLink) => { if (window.confirm(`Hapus tautan "${link.label}"? Foto yang sudah diunggah tetap ada di galeri.`)) void run(async () => { await adminRequest(`${linksApi}/${link.id}`, { method: "DELETE" }); setLinks(list => list.filter(item => item.id !== link.id)); }); };
  const copy = async (link: UploadLink) => {
    try { await navigator.clipboard.writeText(`${window.location.origin}${uploadPagePath(link.token)}`); setMessage(`Tautan "${link.label}" disalin.`); setError(""); }
    catch { setError("Tautan tidak dapat disalin otomatis. Periksa izin clipboard browser."); }
  };
  const toggleSee = () => run(async () => { await adminRequest(adminApi(event.id, "gallery-settings"), { method: "PATCH", body: JSON.stringify({ guests_see_gallery: !see }) }); setSee(!see); });

  return <section className={styles.guestCard} aria-labelledby="upload-links-title">
    <h2 id="upload-links-title" className={styles.guestCardTitle}><Link2 size={18} aria-hidden="true" /> Tautan unggah untuk panitia dan fotografer</h2>
    <p className="field-hint">Tautan ini hanya bisa mengunggah foto ke acara ini, tanpa login. Buat satu per orang atau per keperluan, atur batas waktu dan jumlah foto, dan matikan kapan saja.</p>

    <form className={styles.linkForm} onSubmit={e => { e.preventDefault(); void create(); }}>
      <label className={styles.linkName}>Nama tautan<input value={label} onChange={e => setLabel(e.target.value)} maxLength={80} placeholder="Fotografer Budi" required /></label>
      <label>Berlaku sampai (opsional)<input type="datetime-local" value={until} onChange={e => setUntil(e.target.value)} /></label>
      <label>Batas foto (opsional)<input type="number" min={1} max={2000} inputMode="numeric" value={max} onChange={e => setMax(e.target.value)} placeholder="Tanpa batas" /></label>
      <label className={styles.linkAuto}><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Foto langsung tampil ke tamu (tanpa tinjauan)</label>
      <Button type="submit" disabled={busy || !label.trim()}><Plus size={16} aria-hidden="true" /> Buat tautan</Button>
    </form>

    {error && <Notice tone="error" role="alert">{error}</Notice>}
    {message && <p role="status" className={styles.guestMessage}>{message}</p>}

    {links.length > 0 && <ul className={styles.inlineGuestList} aria-label="Tautan unggah">{links.map(link => {
      const problem = linkProblem(link, link.photos);
      return <li key={link.id}>
        <div>
          <strong>{link.label}</strong>
          <p className="field-hint">
            {!link.active ? "Nonaktif" : !problem ? "Aktif" : /Batas/.test(problem) ? "Penuh" : /belum/.test(problem) ? "Belum dibuka" : "Berakhir"} · {link.photos} foto{link.max_photos ? ` dari ${link.max_photos}` : ""}
            {link.expires_at ? ` · sampai ${when(link.expires_at)}` : ""} · {link.auto_publish ? "langsung tampil" : "menunggu tinjauan"}
          </p>
        </div>
        <div className={styles.inlineGuestActions}>
          <Button type="button" variant="secondary" onClick={() => void copy(link)}><Copy size={16} aria-hidden="true" /> Salin tautan</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => void patch(link, { active: !link.active })}><Power size={16} aria-hidden="true" /> {link.active ? "Matikan" : "Aktifkan"}</Button>
          <Button type="button" variant="secondary" aria-label={`Hapus tautan ${link.label}`} disabled={busy} onClick={() => remove(link)}><Trash2 size={16} aria-hidden="true" /></Button>
        </div>
      </li>;
    })}</ul>}

    <label className={styles.linkSee}>
      <input type="checkbox" checked={see} disabled={busy} onChange={() => void toggleSee()} /> Tamu bisa melihat galeri foto acara ini
    </label>
  </section>;
}
