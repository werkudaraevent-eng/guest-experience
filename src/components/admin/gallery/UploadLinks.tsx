"use client";

import { useState } from "react";
import { Camera, Check, Copy, Link2, Plus, Power, QrCode, Trash2, Tv, X } from "lucide-react";
import { Notice } from "@/components/ui";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { adminApi } from "@/lib/routes";
import { linkProblem, uploadPagePath, type UploadLink } from "@/lib/gallery-links";
import type { EventRecord } from "@/lib/types";
import css from "./upload-links.module.css";

const when = (iso: string | null) => iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : null;

function state(link: UploadLink): { word: string; tone: "ok" | "warn" | "off" } {
  const problem = linkProblem(link, link.photos);
  if (!link.active) return { word: "Nonaktif", tone: "off" };
  if (!problem) return { word: "Aktif", tone: "ok" };
  return { word: /Batas/.test(problem) ? "Penuh" : /belum/.test(problem) ? "Belum dibuka" : "Berakhir", tone: "warn" };
}

/** Per-event upload links for the committee or photographers, plus whether guests see the gallery at all. */
export function UploadLinks({ event, initial, migrated, guestsSee, tvOn = true }: { event: EventRecord; initial: UploadLink[]; migrated: boolean; guestsSee: boolean; tvOn?: boolean }) {
  const [links, setLinks] = useState(initial);
  const [see, setSee] = useState(guestsSee);
  const [tvAllowed, setTvAllowed] = useState(tvOn);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("");
  const [until, setUntil] = useState("");
  const [max, setMax] = useState("");
  const [auto, setAuto] = useState(false);
  const [tv, setTv] = useState(false);
  const [qr, setQr] = useState<{ id: string; src: string } | null>(null);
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
    const result = await adminRequest<UploadLink>(linksApi, { method: "POST", body: JSON.stringify({ label, starts_at: null, expires_at: until ? new Date(until).toISOString() : null, max_photos: max ? Number(max) : null, auto_publish: auto, to_tv: tv }) });
    setLinks(list => [result.data!, ...list]); setLabel(""); setUntil(""); setMax(""); setAuto(false); setTv(false); setCreating(false); setMessage("Tautan dibuat. Salin atau tunjukkan kode QR-nya ke orangnya.");
  });
  const patch = (link: UploadLink, body: Partial<UploadLink>) => run(async () => {
    const result = await adminRequest<UploadLink>(`${linksApi}/${link.id}`, { method: "PATCH", body: JSON.stringify(body) });
    setLinks(list => list.map(item => item.id === link.id ? result.data! : item));
  });
  const remove = (link: UploadLink) => { if (window.confirm(`Hapus tautan "${link.label}"? Foto yang sudah diunggah tetap ada di galeri.`)) void run(async () => { await adminRequest(`${linksApi}/${link.id}`, { method: "DELETE" }); setLinks(list => list.filter(item => item.id !== link.id)); }); };
  const address = (link: UploadLink) => `${window.location.origin}${uploadPagePath(link.token)}`;
  const copy = async (link: UploadLink) => {
    try { await navigator.clipboard.writeText(address(link)); setMessage(`Tautan "${link.label}" disalin.`); setError(""); }
    catch { setError("Tautan tidak dapat disalin otomatis. Periksa izin clipboard browser."); }
  };
  const showQr = (link: UploadLink) => run(async () => {
    if (qr?.id === link.id) { setQr(null); return; }
    const { default: QRCode } = await import("qrcode");
    setQr({ id: link.id, src: await QRCode.toDataURL(address(link), { margin: 1, width: 264, errorCorrectionLevel: "M" }) });
  });
  const toggleTv = () => run(async () => { await adminRequest(adminApi(event.id, "gallery-settings"), { method: "PATCH", body: JSON.stringify({ tv_enabled: !tvAllowed }) }); setTvAllowed(!tvAllowed); });
  const toggleSee = () => run(async () => { await adminRequest(adminApi(event.id, "gallery-settings"), { method: "PATCH", body: JSON.stringify({ guests_see_gallery: !see }) }); setSee(!see); });

  return <section className={css.panel} aria-labelledby="upload-links-title">
    <div className={css.head}>
      <div className={css.title}>
        <span className={css.icon}><Camera size={20} aria-hidden="true" /></span>
        <div>
          <h2 id="upload-links-title">Tautan unggah foto</h2>
          <p>Panitia atau fotografer unggah dari HP tanpa login, hanya ke acara ini.</p>
        </div>
      </div>
      {!creating && <button type="button" className={`${css.btn} ${css.primary}`} onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" /> Tautan baru</button>}
    </div>

    {creating && <form className={css.form} onSubmit={e => { e.preventDefault(); void create(); }}>
      <label className={css.wide}>Untuk siapa atau apa
        <input value={label} onChange={e => setLabel(e.target.value)} maxLength={80} placeholder="Fotografer Budi" required autoFocus />
      </label>
      <label>Berlaku sampai (opsional)<input type="datetime-local" value={until} onChange={e => setUntil(e.target.value)} /></label>
      <label>Batas jumlah foto (opsional)<input type="number" min={1} max={2000} inputMode="numeric" value={max} onChange={e => setMax(e.target.value)} placeholder="Tanpa batas" /></label>
      <label className={`${css.switch} ${css.wide}`}>
        <input type="checkbox" role="switch" checked={auto} onChange={e => setAuto(e.target.checked)} />
        <span>Foto langsung tampil ke tamu<small>Kalau mati, foto menunggu Anda tayangkan dulu.</small></span>
      </label>
      <label className={`${css.switch} ${css.wide}`}>
        <input type="checkbox" role="switch" checked={tv} onChange={e => setTv(e.target.checked)} />
        <span>Kirim foto langsung ke layar TV<small>Foto tampil di TV begitu terunggah, tanpa persetujuan. Lamanya tiap foto diatur di Admin TV, tayangan Foto acara.</small></span>
      </label>
      <div className={css.formActions}>
        <button type="button" className={css.btn} onClick={() => setCreating(false)}>Batal</button>
        <button type="submit" className={`${css.btn} ${css.primary}`} disabled={busy || !label.trim()}><Check size={16} aria-hidden="true" /> Buat tautan</button>
      </div>
    </form>}

    {error && <Notice tone="error" role="alert">{error}</Notice>}
    {message && <p role="status" className={css.msg}>{message}</p>}

    {links.length === 0 && !creating ? <p className={css.empty}>Belum ada tautan. Buat satu untuk tiap fotografer atau panitia lapangan.</p> : <ul className={css.list} aria-label="Tautan unggah">{links.map(link => {
      const s = state(link);
      const pct = link.max_photos ? Math.min(100, Math.round((link.photos / link.max_photos) * 100)) : 0;
      return <li key={link.id} className={css.card} data-state={s.tone === "off" ? "off" : undefined}>
        <div className={css.cardTop}>
          <p className={css.name}>{link.label}</p>
          <span className={css.chip} data-tone={s.tone === "off" ? undefined : s.tone}>{s.word}</span>
        </div>
        <div className={css.meter}>
          <span><b>{link.photos}</b> foto{link.max_photos ? ` dari ${link.max_photos}` : " terunggah"}</span>
          {link.max_photos && <div className={css.bar} aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>}
        </div>
        <div className={css.chips}>
          <span className={css.chip}>{link.auto_publish ? "Langsung tampil" : "Menunggu tinjauan"}</span>
          {link.to_tv && <span className={css.chip} data-tone="ok"><Tv size={12} aria-hidden="true" /> Layar TV</span>}
          {link.expires_at && <span className={css.chip}>Sampai {when(link.expires_at)}</span>}
        </div>
        <div className={css.actions}>
          <button type="button" className={`${css.btn} ${css.primary}`} onClick={() => void copy(link)}><Copy size={16} aria-hidden="true" /> Salin tautan</button>
          <button type="button" className={css.btn} disabled={busy} aria-pressed={qr?.id === link.id} onClick={() => void showQr(link)}><QrCode size={16} aria-hidden="true" /> Kode QR</button>
          <button type="button" className={css.btn} disabled={busy} onClick={() => void patch(link, { active: !link.active })}>{link.active ? <><Power size={16} aria-hidden="true" /> Matikan</> : <><Link2 size={16} aria-hidden="true" /> Aktifkan</>}</button>
          <button type="button" className={`${css.btn} ${css["icon-btn"]}`} aria-label={`Hapus tautan ${link.label}`} disabled={busy} onClick={() => remove(link)}><Trash2 size={16} aria-hidden="true" /></button>
        </div>
        {qr?.id === link.id && <div className={css.qr}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made here */}
          <img src={qr.src} alt={`Kode QR tautan unggah ${link.label}`} />
          <p>Minta orangnya memindai kode ini dengan kamera HP. Tampilkan hanya kepada orang yang boleh mengunggah.</p>
          <button type="button" className={`${css.btn} ${css["icon-btn"]}`} aria-label="Tutup kode QR" onClick={() => setQr(null)}><X size={16} aria-hidden="true" /></button>
        </div>}
      </li>;
    })}</ul>}

    <hr className={css.divider} />
    <label className={css.switch}>
      <input type="checkbox" role="switch" checked={see} disabled={busy} onChange={() => void toggleSee()} />
      <span>Bagikan galeri ke tamu<small>Nyalakan setelah acara, saat foto siap dibagikan. Selama mati, halaman galeri dan tombol unduh ditutup untuk tamu.</small></span>
    </label>
    <label className={css.switch}>
      <input type="checkbox" role="switch" checked={tvAllowed} disabled={busy} onChange={() => void toggleTv()} />
      <span>Foto acara ini boleh tampil di layar TV<small>Kalau dimatikan, semua foto acara ini keluar dari layar TV. Foto tidak dihapus.</small></span>
    </label>
  </section>;
}
