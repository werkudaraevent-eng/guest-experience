"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, Copy, ExternalLink, Link2Off, MessageCircle, RefreshCw, Tv } from "lucide-react";
import { Ask, Group, Pick, RowButton, RowInfo } from "@/components/hr/ui";
import { uploadPagePath } from "@/lib/gallery-links";
import { VISIT_PHOTOS_MOST, type HostingPhoto, type HostingPhotoLink, type PhotoLinkPatch, type VisitPhotos as Photos } from "@/lib/hosting/gallery";
import type { Visit } from "@/lib/hosting/visit";
import css from "./hosting.module.css";

/** What the photos part asks of the server (the real app); without it the prototype keeps a made-up link in memory. */
export type PhotosApi = {
  load(visitId: string): Promise<Photos & { ready: boolean }>;
  makeLink(visitId: string): Promise<HostingPhotoLink>;
  changeLink(visitId: string, patch: PhotoLinkPatch): Promise<HostingPhotoLink>;
  setTv(visitId: string, photoId: string, onTv: boolean): Promise<HostingPhoto>;
  remove(visitId: string, photoId: string): Promise<void>;
  /** The address that downloads the original. */
  download(visitId: string, photoId: string): string;
};

const prototypeApi: PhotosApi = {
  load: async () => ({ link: null, photos: [], most: VISIT_PHOTOS_MOST, ready: true }),
  makeLink: async () => ({ token: "contoh1012-k7q2mx9a", active: true, toTv: false, lastUsedAt: null }),
  changeLink: async (_id, patch) => ({ token: "contoh1012-k7q2mx9a", active: patch.active ?? true, toTv: patch.toTv ?? false, lastUsedAt: null }),
  setTv: async () => { throw new Error("Prototipe: belum ada foto."); },
  remove: async () => {},
  download: () => "#",
};

const errorOf = (error: unknown) => error instanceof Error && error.message ? error.message : "Belum berhasil. Coba lagi.";

/**
 * "Foto kunjungan" (10 Dec 2026): one upload link per visit for the photographer or the team on the day (no sign-in, up to 500
 * photos of 25 MB, HEIC turned on the phone), whether its photos go straight to the lobby TV, and the photos themselves: on or
 * off the TV, the original downloaded, removed. For the visit's owner and HR/GA.
 */
export function VisitPhotos({ visit, api = prototypeApi, onSay }: { visit: Visit; api?: PhotosApi; onSay(text: string, problem?: boolean): void }) {
  const [data, setData] = useState<(Photos & { ready: boolean }) | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<HostingPhoto | null>(null);
  const [ask, setAsk] = useState<{ title: string; message: string; action: string; run(): void } | null>(null);

  const load = useCallback(async () => {
    try { setData(await api.load(visit.id)); setFailed(""); } catch (error) { setFailed(errorOf(error)); }
  }, [api, visit.id]);
  // Loads the visit's photos when it opens or changes; the load sets state after the await, not during the effect.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const run = async (work: () => Promise<void>, done?: string) => {
    setBusy(true);
    try { await work(); if (done) onSay(done); } catch (error) { onSay(errorOf(error), true); } finally { setBusy(false); }
  };
  const setLink = (link: HostingPhotoLink) => setData(current => current && { ...current, link });
  const change = (patch: PhotoLinkPatch, done: string) => run(async () => setLink(await api.changeLink(visit.id, patch)), done);

  if (failed && !data) return <Group label="Foto kunjungan" icons>
    <RowButton icon={<RefreshCw size={20} />} title="Foto belum termuat" sub={failed} onClick={() => void load()} />
  </Group>;
  if (!data) return <Group label="Foto kunjungan" icons><RowInfo icon={<Camera size={20} />} title="Memuat foto…" /></Group>;
  if (!data.ready) return <Group label="Foto kunjungan" icons><RowInfo icon={<Camera size={20} />} title="Foto kunjungan" value="Sedang disiapkan" /></Group>;

  const { link, photos } = data;
  const address = link ? `${typeof window === "undefined" ? "" : window.location.origin}${uploadPagePath(link.token)}` : "";
  const message = `Unggah foto kunjungan "${visit.title}" lewat tautan ini (tanpa login, bisa banyak sekaligus):\n${address}`;
  const copy = () => run(async () => { await navigator.clipboard.writeText(address); }, "Tautan disalin.");

  return <>
    <Group label="Foto kunjungan" icons note={`Untuk fotografer atau tim di lapangan: buka tautannya di HP, tanpa login. Sampai ${VISIT_PHOTOS_MOST} foto, 25 MB per foto, HEIC diubah otomatis.`}>
      {!link
        ? <RowButton icon={<Camera size={20} />} title="Buat tautan unggah foto" sub="Satu tautan untuk kunjungan ini" onClick={() => void run(async () => setLink(await api.makeLink(visit.id)), "Tautan unggah siap.")} />
        : <>
          <li className={css.linkBox}>
            <p className={css.linkAddress} data-off={!link.active || undefined}>{address.replace(/^https?:\/\//, "")}</p>
            {link.active
              ? <div className={css.linkActions}>
                <button type="button" onClick={() => void copy()} disabled={busy}><Copy size={18} aria-hidden />Salin</button>
                <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden />WhatsApp</a>
                <a href={uploadPagePath(link.token)} target="_blank" rel="noreferrer"><ExternalLink size={18} aria-hidden />Unggah</a>
              </div>
              : <p className={css.small}>Tautan ini mati. Foto yang sudah masuk tetap ada.</p>}
          </li>
          <RowButton icon={<Tv size={20} />} title="Langsung tampil di TV" value={link.toTv ? "Nyala" : "Mati"} chevron={false}
            sub={link.toTv ? "Setiap foto dari tautan ini langsung tayang di TV lobi." : "Foto masuk ke sini dulu. Pilih sendiri yang tayang di TV."}
            onClick={() => void change({ toTv: !link.toTv }, link.toTv ? "Foto baru tidak lagi langsung ke TV." : "Foto baru langsung tampil di TV.")} />
          <RowButton icon={<Link2Off size={20} />} title={link.active ? "Matikan tautan" : "Nyalakan tautan lagi"} chevron={false}
            onClick={() => link.active
              ? setAsk({ title: "Matikan tautan?", message: "Tautan tidak bisa dipakai mengunggah lagi. Foto yang sudah masuk tetap ada.", action: "Matikan", run: () => void change({ active: false }, "Tautan dimatikan.") })
              : void change({ active: true }, "Tautan menyala lagi.")} />
          {link.active && <RowButton icon={<RefreshCw size={20} />} title="Ganti alamat tautan" sub="Alamat lama langsung tidak berlaku" chevron={false}
            onClick={() => setAsk({ title: "Ganti alamat tautan?", message: "Alamat lama langsung tidak berlaku. Kirim alamat baru ke fotografer.", action: "Ganti alamat", run: () => void change({ renew: true }, "Alamat baru siap. Kirim ulang ke fotografer.") })} />}
        </>}
    </Group>

    {link && <section className={css.photoBlock} aria-labelledby={`foto-${visit.id}`}>
      <div className={css.photoHead}>
        <h2 id={`foto-${visit.id}`} className={css.sectionTitle}>{photos.length ? `${photos.length} foto` : "Belum ada foto"}</h2>
        <button type="button" className={css.more} aria-label="Muat ulang foto" onClick={() => void run(load)} disabled={busy}><RefreshCw size={20} aria-hidden /></button>
      </div>
      {photos.length === 0
        ? <p className={css.small}>Foto yang diunggah lewat tautan muncul di sini. Tekan muat ulang untuk melihat yang baru.</p>
        : <ul className={css.photoGrid}>{photos.map((photo, index) => <li key={photo.id}>
          <button type="button" className={css.photoTile} onClick={() => setPicked(photo)} aria-label={`Foto ${index + 1}${photo.onTv ? ", tampil di TV" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived storage address, not optimisable */}
            <img src={photo.thumb} alt="" loading="lazy" decoding="async" />
            {photo.onTv && <span className={css.photoBadge}><Tv size={13} aria-hidden />TV</span>}
          </button>
        </li>)}</ul>}
    </section>}

    {picked && <Pick title="Foto kunjungan" onCancel={() => setPicked(null)}
      options={[
        { value: "tv", label: picked.onTv ? "Turunkan dari TV" : "Tampilkan di TV", sub: picked.onTv ? "Foto tidak lagi tayang di TV lobi" : "Tayang di TV lobi lewat tayangan Foto acara" },
        { value: "unduh", label: "Unduh foto asli" },
        { value: "hapus", label: "Hapus foto" },
      ]}
      onPick={value => {
        const photo = picked; setPicked(null);
        if (value === "unduh") window.open(api.download(visit.id, photo.id), "_blank", "noopener");
        else if (value === "tv") void run(async () => {
          const next = await api.setTv(visit.id, photo.id, !photo.onTv);
          setData(current => current && { ...current, photos: current.photos.map(item => item.id === photo.id ? next : item) });
        }, photo.onTv ? "Foto turun dari TV." : "Foto tampil di TV.");
        else setAsk({ title: "Hapus foto ini?", message: "Foto dan berkas aslinya dihapus, tidak bisa dikembalikan.", action: "Hapus", run: () => void run(async () => {
          await api.remove(visit.id, photo.id);
          setData(current => current && { ...current, photos: current.photos.filter(item => item.id !== photo.id) });
        }, "Foto dihapus.") });
      }} />}
    {ask && <Ask title={ask.title} message={ask.message} action={ask.action} danger onCancel={() => setAsk(null)} onAction={() => { ask.run(); setAsk(null); }} />}
  </>;
}
