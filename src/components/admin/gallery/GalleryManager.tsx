"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Eye, EyeOff, ImageUp, Trash2, Tv } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { galleryStatusLabels, type GalleryPhoto, type GalleryStatus } from "@/lib/gallery";
import type { EventRecord } from "@/lib/types";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import styles from "@/components/admin/admin.module.css";
import { adminApi, galleryPath } from "@/lib/routes";
import { UploadLinks } from "./UploadLinks";
import type { UploadLink } from "@/lib/gallery-links";
import { inParallel, photoAccept as accept, uploadPhoto } from "@/components/gallery/upload-client";

type Filter = "all" | "tv" | GalleryStatus;
const filters: { key: Filter; label: string }[] = [
  { key: "all", label: "Semua" }, { key: "pending", label: "Menunggu tinjauan" }, { key: "ready", label: "Tayang" }, { key: "hidden", label: "Disembunyikan" }, { key: "tv", label: "Di layar TV" },
];

/** Upload, review and publish the photos of one event. Guests only see photos marked Tayang. */
export function GalleryManager({ event, initial, configured, migrated, links = [], linksMigrated = false, guestsSee = false, tvOn = true }: { event: EventRecord; initial: GalleryPhoto[]; configured: boolean; migrated: boolean; links?: UploadLink[]; linksMigrated?: boolean; guestsSee?: boolean; tvOn?: boolean }) {
  const [photos, setPhotos] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [progress, setProgress] = useState("");
  const [failures, setFailures] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const base = adminApi(event.id, "gallery");

  if (!configured) return <Notice tone="warning">
    <strong>Penyimpanan foto belum disiapkan.</strong> Galeri memakai Cloudflare R2. Setelah bucket dibuat, isi <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>, <code>R2_SECRET_ACCESS_KEY</code>, dan <code>R2_BUCKET</code> di Vercel, lalu deploy ulang. Langkahnya ada di <code>docs/setup.md</code> bagian Galeri foto.
  </Notice>;
  if (!migrated) return <Notice tone="warning">Galeri menunggu migrasi <code>202610210002_gallery_photos.sql</code>.</Notice>;

  async function upload(files: File[]) {
    setBusy(true); setError(""); setFailures([]);
    const failed: string[] = [];
    let done = 0;
    setProgress(`Mengunggah 0 dari ${files.length}`);
    await inParallel(files, 3, async file => {
      try {
        const photo = await uploadPhoto<GalleryPhoto>(file, { start: base, complete: id => `${base}/${id}/complete` });
        setPhotos(list => [...list, photo]);
      } catch (cause) {
        failed.push(`${file.name}: ${cause instanceof Error ? cause.message : errorMessage(cause)}`);
      }
      done += 1; setProgress(`Mengunggah ${done} dari ${files.length}`);
    });
    setFailures(failed);
    setProgress(`${files.length - failed.length} dari ${files.length} foto terunggah dan menunggu tinjauan.`);
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  async function patch(photo: GalleryPhoto, body: Partial<GalleryPhoto>) {
    setError("");
    try {
      const result = await adminRequest<GalleryPhoto>(`${base}/${photo.id}`, { method: "PATCH", body: JSON.stringify(body) });
      setPhotos(list => list.map(item => item.id === photo.id ? result.data! : item));
    } catch (cause) { setError(errorMessage(cause)); }
  }
  async function remove(photo: GalleryPhoto) {
    if (!window.confirm("Hapus foto ini dari galeri dan penyimpanan? Tindakan ini tidak bisa dibatalkan.")) return;
    setError("");
    try { await adminRequest(`${base}/${photo.id}`, { method: "DELETE" }); setPhotos(list => list.filter(item => item.id !== photo.id)); }
    catch (cause) { setError(errorMessage(cause)); }
  }
  async function publishPending() {
    setBusy(true);
    for (const photo of photos.filter(item => item.status === "pending")) await patch(photo, { status: "ready" });
    setBusy(false);
  }

  const shown = photos.filter(photo => filter === "all" ? photo.status !== "uploading" : filter === "tv" ? !!photo.on_tv && photo.status !== "uploading" : photo.status === filter);
  const onTv = photos.filter(photo => photo.on_tv && photo.status !== "hidden" && photo.status !== "uploading").length;
  const pending = photos.filter(photo => photo.status === "pending").length;
  return <div className="stack">
    <section className={styles.guestCard} aria-labelledby="gallery-upload-title">
      <h2 id="gallery-upload-title" className={styles.guestCardTitle}><ImageUp size={18} aria-hidden="true" /> Unggah foto acara</h2>
      <p className="field-hint">Pilih banyak foto sekaligus (JPEG, PNG, WebP, atau HEIC, maksimal 25 MB per foto). Berkas asli disimpan untuk diunduh tamu; versi tampilan dibuat otomatis. Foto baru menunggu tinjauan dan belum terlihat tamu.</p>
      <label className={styles.galleryPick}>
        <input ref={input} type="file" accept={accept} multiple disabled={busy} onChange={e => { const files = [...(e.target.files ?? [])]; if (files.length) void upload(files); }} />
        <span>{busy ? "Mengunggah…" : "Pilih foto"}</span>
      </label>
      {progress && <p role="status" className={styles.guestMessage}>{progress}</p>}
      {failures.length > 0 && <Notice tone="error"><strong>Belum terunggah:</strong><ul>{failures.map(item => <li key={item}>{item}</li>)}</ul></Notice>}
    </section>

    <UploadLinks event={event} initial={links} migrated={linksMigrated} guestsSee={guestsSee} tvOn={tvOn} />

    {error && <Notice tone="error" role="alert">{error}</Notice>}
    <div className={styles.galleryBar}>
      <nav className={styles.galleryFilters} aria-label="Saring foto">
        {filters.map(item => <button key={item.key} type="button" aria-pressed={filter === item.key} onClick={() => setFilter(item.key)}>
          {item.label} ({item.key === "all" ? photos.filter(photo => photo.status !== "uploading").length : item.key === "tv" ? photos.filter(photo => photo.on_tv && photo.status !== "uploading").length : photos.filter(photo => photo.status === item.key).length})
        </button>)}
      </nav>
      {pending > 0 && <Button type="button" disabled={busy} onClick={() => void publishPending()}><Eye size={16} aria-hidden="true" /> Tayangkan {pending} foto yang menunggu</Button>}
    </div>

    {filter === "tv" && <p className="field-hint">{onTv} foto tampil di layar TV (14 hari terakhir, paling banyak 30, terbaru dulu). Foto yang disembunyikan ikut hilang dari TV. Lama tampil tiap foto diatur di <Link href="/admin/tv/tayangan">Admin TV</Link>, tayangan Foto acara.</p>}

    {shown.length === 0 ? <p>Belum ada foto di sini.</p> : <ul className={styles.galleryGrid}>
      {shown.map(photo => <li key={photo.id} className={styles.galleryItem}>
        {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 address, not optimisable */}
        <img src={photo.thumb_url} alt={photo.alt || photo.caption || "Foto acara"} loading="lazy" />
        <span className={styles.galleryStatus} data-status={photo.status}>{galleryStatusLabels[photo.status]}{photo.on_tv ? " · TV" : ""}</span>
        <input aria-label="Keterangan foto" placeholder="Keterangan (opsional)" defaultValue={photo.caption} maxLength={300}
          onBlur={e => { if (e.target.value.trim() !== photo.caption) void patch(photo, { caption: e.target.value.trim() }); }} />
        <div className={styles.galleryActions}>
          {photo.status === "ready"
            ? <button type="button" className={styles.galleryBtn} title="Sembunyikan dari tamu" aria-label="Sembunyikan dari tamu" onClick={() => void patch(photo, { status: "hidden" })}><EyeOff size={18} aria-hidden="true" /><span>Sembunyi</span></button>
            : <button type="button" className={styles.galleryBtn} title="Tayangkan ke tamu" aria-label="Tayangkan ke tamu" onClick={() => void patch(photo, { status: "ready" })}><Eye size={18} aria-hidden="true" /><span>Tayang</span></button>}
          <button type="button" className={styles.galleryBtn} data-on={photo.on_tv || undefined} aria-pressed={!!photo.on_tv} title={photo.on_tv ? "Turunkan dari layar TV" : "Tampilkan di layar TV"} aria-label={photo.on_tv ? "Turunkan dari layar TV" : "Tampilkan di layar TV"} onClick={() => void patch(photo, { on_tv: !photo.on_tv })}><Tv size={18} aria-hidden="true" /><span>{photo.on_tv ? "Lepas TV" : "Ke TV"}</span></button>
          <button type="button" className={styles.galleryBtn} data-danger title="Hapus foto" aria-label="Hapus foto" onClick={() => void remove(photo)}><Trash2 size={18} aria-hidden="true" /></button>
        </div>
      </li>)}
    </ul>}
    {event.status === "published" && <p className="field-hint">Tamu melihat foto yang tayang di <a href={galleryPath(event)} target="_blank" rel="noopener noreferrer">{galleryPath(event)}</a>.</p>}
  </div>;
}
