"use client";

import { useState } from "react";
import { Eye, EyeOff, Images, Trash2 } from "lucide-react";
import { ConsoleButton, FilterChips, PageHeader, Pill, type Crumb } from "@/components/console";
import { Notice } from "@/components/ui";
import { adminRequest } from "@/components/admin/shared/api";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { MessageLine, useRun, type Message } from "@/components/admin/wam-acara/isi/fields";
import { adminWhen } from "@/lib/main-wam/modul/admin";
import { sourceOf } from "@/lib/main-wam/fotografer/album";
import { photographerStatusTone, photographerStatusWords } from "@/lib/main-wam/fotografer/admin-words";
import { mainWamAdminApi } from "@/lib/routes";
import type { AdminAlbum, AdminPhotoItem, AdminPhotoPage, AdminPhotographer } from "@/lib/server/main-wam/fotografer/admin";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./fotografer-admin.module.css";

/*
 * Admin WAM 2026 → Fotografer → one photographer: their albums (hide or show a whole album, delete it) and a grid of their photos (hide or
 * show a single photo, delete it). A hidden photo or album is gone from the app's Galeri but stays for the photographer and here, and can
 * be shown again; a deleted one is gone for good, files included. Every deletion asks first.
 */

export type PhotographerDetailData = { photographer: AdminPhotographer; page: AdminPhotoPage };

const timeOf = (iso: string) => adminWhen(iso);

export function PhotographerDetail({ initial, crumbs }: { initial: PhotographerDetailData; crumbs: readonly Crumb[] }) {
  const [photographer, setPhotographer] = useState(initial.photographer);
  const [page, setPage] = useState(initial.page);
  const [album, setAlbum] = useState<string>("semua");
  const [message, setMessage] = useState<Message>(null);
  const [loading, setLoading] = useState(false);
  const { busy, run } = useRun(setMessage);
  const [confirm, confirmDialog] = useConfirm();
  const team = sourceOf(photographer.id) === "tim";

  const filterOf = (value: string) => (value === "semua" ? undefined : value);
  async function refresh(next = album) {
    const [fresh, photos] = await Promise.all([
      adminRequest<{ photographers: AdminPhotographer[] }>(mainWamAdminApi.photographers),
      adminRequest<AdminPhotoPage>(mainWamAdminApi.photographerPhotos(photographer.id, { album: filterOf(next) })),
    ]);
    const found = fresh.data!.photographers.find(item => item.id === photographer.id);
    if (found) setPhotographer(found);
    setPage(photos.data!);
  }
  async function choose(next: string) {
    setAlbum(next);
    setLoading(true);
    try { const photos = await adminRequest<AdminPhotoPage>(mainWamAdminApi.photographerPhotos(photographer.id, { album: filterOf(next) })); setPage(photos.data!); }
    catch { setMessage({ tone: "error", text: "Foto belum termuat. Coba lagi." }); }
    finally { setLoading(false); }
  }
  async function more() {
    if (!page.next) return;
    setLoading(true);
    try {
      const photos = await adminRequest<AdminPhotoPage>(mainWamAdminApi.photographerPhotos(photographer.id, { album: filterOf(album), before: page.next }));
      setPage(current => ({ ...photos.data!, items: [...current.items, ...photos.data!.items.filter(item => !current.items.some(other => other.id === item.id))], total: current.total }));
    } catch { setMessage({ tone: "error", text: "Foto belum termuat. Coba lagi." }); }
    finally { setLoading(false); }
  }

  async function toggleAlbum(item: AdminAlbum) {
    const hide = !item.hiddenAt;
    if (hide && !(await confirm({ title: `Sembunyikan album ${item.title}?`, body: `Semua foto di album ini hilang dari Galeri aplikasi. ${team ? "Pengunggahnya" : "Fotografer"} tetap melihatnya, dan album bisa ditampilkan lagi kapan saja.`, confirmLabel: "Sembunyikan album" }))) return;
    await run(`album-${item.id}`, async () => { const result = await adminRequest(mainWamAdminApi.photographerAlbum(item.id), { method: "PATCH", body: JSON.stringify({ hidden: hide }) }); await refresh(); return result.message; });
  }
  async function deleteAlbum(item: AdminAlbum) {
    const count = item.photos + item.hidden;
    if (!(await confirm({ title: `Hapus album ${item.title}?`, body: `${count.toLocaleString("id-ID")} foto di album ini dihapus untuk selamanya, dari Galeri dan dari penyimpanan. Tidak bisa dibatalkan.`, confirmLabel: "Hapus album dan fotonya", danger: true }))) return;
    if (album === item.id) { setAlbum("semua"); }
    await run(`hapus-album-${item.id}`, async () => { const result = await adminRequest(mainWamAdminApi.photographerAlbum(item.id), { method: "DELETE" }); await refresh(album === item.id ? "semua" : album); return result.message; });
  }
  async function togglePhoto(item: AdminPhotoItem) {
    await run(`foto-${item.id}`, async () => {
      const result = await adminRequest(mainWamAdminApi.photographerPhoto(item.id), { method: "PATCH", body: JSON.stringify({ hidden: !item.hidden }) });
      setPage(current => ({ ...current, items: current.items.map(photo => (photo.id === item.id ? { ...photo, hidden: !item.hidden } : photo)) }));
      await refresh();
      return result.message;
    });
  }
  async function deletePhoto(item: AdminPhotoItem) {
    if (!(await confirm({ title: "Hapus foto ini?", body: "Foto dihapus untuk selamanya, dari Galeri dan dari penyimpanan. Tidak bisa dibatalkan.", confirmLabel: "Hapus foto", danger: true }))) return;
    await run(`hapus-${item.id}`, async () => {
      const result = await adminRequest(mainWamAdminApi.photographerPhoto(item.id), { method: "DELETE" });
      setPage(current => ({ ...current, items: current.items.filter(photo => photo.id !== item.id) }));
      await refresh();
      return result.message;
    });
  }

  const chips = [{ value: "semua", label: "Semua album", count: photographer.photos }, ...photographer.albums.map(item => ({ value: item.id, label: item.title, count: item.photos + item.hidden }))];
  return <div className={css.page}>
    <PageHeader crumbs={crumbs} title={photographer.name} subtitle={[team ? "Panitia dan intern" : photographer.studio, `${photographer.photos.toLocaleString("id-ID")} foto`].filter(Boolean).join(" · ")} />
    <div className={css.chips}>
      {team ? <Pill tone={photographer.revokedAt ? "neutral" : "ok"}>{photographer.revokedAt ? "Unggahan dihentikan" : "Unggahan dibuka"}</Pill>
        : <Pill tone={photographerStatusTone[photographer.status]}>Tautan {photographerStatusWords[photographer.status].toLowerCase()}</Pill>}
      {photographer.hiddenPhotos > 0 && <Pill tone="warn">{photographer.hiddenPhotos.toLocaleString("id-ID")} foto disembunyikan</Pill>}
    </div>
    <MessageLine message={message} />

    <section aria-labelledby="fg-albums" className={css.page}>
      <h2 id="fg-albums" className={css.itemTitle}>Album</h2>
      {photographer.albums.length ? <ul className={own.albums}>
        {photographer.albums.map(item => <li key={item.id} className={`${own.album} ${item.hiddenAt ? own.albumHidden : ""}`}>
          <div className={own.albumText}>
            <h3 className={own.albumTitle}>{item.title}</h3>
            <p className={own.albumMeta}>{item.photos.toLocaleString("id-ID")} tampil{item.hidden ? ` · ${item.hidden.toLocaleString("id-ID")} foto disembunyikan` : ""}{item.hiddenAt ? " · album disembunyikan dari aplikasi" : ""}</p>
          </div>
          <div className={own.albumActions}>
            {item.hiddenAt && <Pill tone="warn">Disembunyikan</Pill>}
            <ConsoleButton icon={item.hiddenAt ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />} disabled={busy !== null} onClick={() => void toggleAlbum(item)}>{item.hiddenAt ? "Tampilkan album" : "Sembunyikan album"}</ConsoleButton>
            <button type="button" className={`${css.textButton} ${css.dangerButton}`} disabled={busy !== null} onClick={() => void deleteAlbum(item)}><Trash2 size={16} aria-hidden />Hapus album</button>
          </div>
        </li>)}
      </ul> : <div className={css.empty}><Images size={24} aria-hidden /><h3>Belum ada foto</h3><p>Album dibuat otomatis saat foto pertama diunggah.</p></div>}
    </section>

    {photographer.albums.length > 0 && <section aria-labelledby="fg-photos" className={css.page}>
      <h2 id="fg-photos" className={css.itemTitle}>Foto</h2>
      {photographer.albums.length > 1 && <FilterChips label="Saring menurut album" chips={chips} value={album} onChange={value => void choose(value)} />}
      {loading && !page.items.length && <ul className={own.photos} aria-hidden>{Array.from({ length: 8 }, (_, index) => <li key={index} className={own.skeleton} />)}</ul>}
      {!loading && !page.items.length && <Notice tone="info">Tidak ada foto di pilihan ini.</Notice>}
      {page.items.length > 0 && <ul className={own.photos} aria-label={team ? "Foto Tim WAM" : "Foto fotografer"}>
        {page.items.map(item => <li key={item.id} className={own.photo}>
          <a className={`${own.photoFrame} ${item.hidden ? own.photoHidden : ""}`} href={mainWamAdminApi.photographerPhotoFile(item.id, "besar")} target="_blank" rel="noopener noreferrer" aria-label={`Buka foto ${timeOf(item.takenAt)} di tab baru`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
            {item.urls.tile && <img src={item.urls.tile} alt="" loading="lazy" decoding="async" />}
            {item.hidden && <span className={own.badge}>Disembunyikan</span>}
          </a>
          <p className={own.photoMeta}>{timeOf(item.takenAt)} · {item.album.title}</p>
          <div className={own.photoActions}>
            <button type="button" className={css.iconButton} disabled={busy !== null} onClick={() => void togglePhoto(item)} aria-label={item.hidden ? "Tampilkan foto di aplikasi" : "Sembunyikan foto dari aplikasi"} title={item.hidden ? "Tampilkan" : "Sembunyikan"}>
              {item.hidden ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />}
            </button>
            <button type="button" className={`${css.iconButton} ${css.iconDanger}`} disabled={busy !== null} onClick={() => void deletePhoto(item)} aria-label="Hapus foto" title="Hapus"><Trash2 size={18} aria-hidden /></button>
          </div>
        </li>)}
      </ul>}
      {page.next && <div className={own.more}><ConsoleButton disabled={loading} onClick={() => void more()}>{loading ? "Memuat…" : "Muat lagi"}</ConsoleButton></div>}
    </section>}
    {confirmDialog}
  </div>;
}
