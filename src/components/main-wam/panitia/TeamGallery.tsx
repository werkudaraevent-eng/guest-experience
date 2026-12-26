"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronRight, ImagePlus, Images, RotateCcw, Trash2 } from "lucide-react";
import { AlbumSheet, QueueRow } from "@/components/main-wam/fotografer/Portal";
import portal from "@/components/main-wam/fotografer/portal.module.css";
import type { EngineSnapshot, UploadState } from "@/components/main-wam/fotografer/upload/engine";
import { isPhotoFile } from "@/components/main-wam/fotografer/upload/prepare";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, EmptyState, ProgressBar, SectionHeader, Sheet, useToast } from "@/components/main-wam/ui";
import type { AlbumChoice, PhotographerPhotoItem } from "@/lib/main-wam/fotografer/types";
import { clock, shortDate } from "@/lib/main-wam/panitia/format";
import { wibDate } from "@/lib/main-wam/rundown";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import type { OwnPage } from "@/lib/server/main-wam/fotografer/portal";
import type { TeamGalleryData } from "@/lib/server/main-wam/fotografer/team";
import { useServerState } from "./api";
import css from "./team-gallery.module.css";
import { teamUploader } from "./teamUploader";

const NOTHING: EngineSnapshot = { items: [], counts: { menunggu: 0, disiapkan: 0, mengirim: 0, selesai: 0, dilewati: 0, gagal: 0 }, active: 0, invalid: false };
const never = () => () => undefined;
const QUEUE_SHOWN = 20;
/** What needs the person first, then what moves. */
const ORDER: Record<UploadState, number> = { gagal: 0, mengirim: 1, disiapkan: 2, menunggu: 3, selesai: 4, dilewati: 5 };

/** "Seluruh hari" alone does not say which day. */
const albumName = (album: Pick<AlbumChoice, "kind" | "title" | "day">) => (album.kind === "hari" && album.day ? `Seluruh hari, ${shortDate(album.day)}` : album.title);

/**
 * Lapangan → Unggah ke Galeri: pick many photos, check the album once, send. Participants see them at once (Momen,
 * Galeri, tab Fotografer), so the question before sending names the album and says so. Below: what was sent, to look at
 * or take back (a Navigator's own; Panitia WAM sees the whole team's).
 */
export function TeamGallery({ person, all, choices, suggested, storageReady, open, photos }: TeamGalleryData) {
  const toast = useToast();
  const [uploader] = useState(() => teamUploader(person));
  const queue = useSyncExternalStore(uploader?.subscribe ?? never, uploader?.snapshot ?? (() => NOTHING), () => NOTHING);
  const [picked, setPicked] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [asking, setAsking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const album = choices.find(choice => choice.key === (picked ?? suggested)) ?? choices[0];
  const ready = storageReady && open;

  const [sent, setSent] = useServerState<OwnPage>(photos);
  const [more, setMore] = useState(false);
  const [viewing, setViewing] = useState<PhotographerPhotoItem | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const reload = useCallback(() => { mwRequest<OwnPage>(mainWamApi.fieldPhotos()).then(({ data }) => setSent(data)).catch(() => undefined); }, [setSent]);
  // A photo kept: the grid catches up (once for a burst).
  useEffect(() => {
    if (!uploader) return;
    let timer: number | undefined;
    const off = uploader.onKept(() => { window.clearTimeout(timer); timer = window.setTimeout(reload, 1200); });
    return () => { off(); window.clearTimeout(timer); };
  }, [uploader, reload]);

  function choose(list: File[]) {
    if (!list.length) return;
    const found = list.filter(isPhotoFile);
    if (!found.length) { toast.show({ text: "Pilih foto, bukan video atau berkas lain.", tone: "error" }); return; }
    setFiles(found);
    setAsking(true);
  }
  async function sendAll() {
    setAsking(false);
    if (!uploader || !album) return;
    uploader.clearFinished();
    const { added, duplicates } = await uploader.add(files, album.key);
    if (duplicates) toast.show({ text: added ? `${added} foto dikirim, ${duplicates} sudah ada di daftar.` : "Foto ini sudah ada di daftar kirim.", tone: "info" });
  }
  async function loadMore() {
    if (!sent.next || more) return;
    setMore(true);
    try {
      const { data } = await mwRequest<OwnPage>(mainWamApi.fieldPhotos(sent.next));
      setSent(current => ({ ...current, next: data.next, items: [...current.items, ...data.items.filter(item => !current.items.some(other => other.id === item.id))] }));
    } catch (error) { toast.show({ text: failText(error), tone: "error" }); }
    setMore(false);
  }
  async function remove() {
    if (!viewing || busy) return;
    setBusy(true);
    try {
      await mwRequest(mainWamApi.fieldPhoto(viewing.id), { method: "DELETE" });
      setSent(current => ({ ...current, total: current.total === null ? null : Math.max(0, current.total - 1), items: current.items.filter(item => item.id !== viewing.id) }));
      setViewing(null);
      // "6 foto terkirim" is no longer true once one is gone.
      if (!going) uploader?.clearFinished();
      toast.show({ text: "Foto dihapus dari Galeri.", tone: "success" });
    } catch (error) { toast.show({ text: failText(error), tone: "error" }); }
    setRemoving(false);
    setBusy(false);
  }

  const { counts, active } = queue;
  const total = queue.items.length;
  const going = active > 0 || counts.gagal > 0;
  const rows = [...queue.items].sort((a, b) => ORDER[a.state] - ORDER[b.state]).slice(0, QUEUE_SHOWN);
  return <>
    <ScreenContent>
      {!storageReady && <Banner tone="warning" title="Penyimpanan foto belum siap">Foto belum bisa dikirim. Beri tahu Admin WAM.</Banner>}
      {!open && <Banner tone="warning" title="Unggah foto sedang dimatikan">Admin WAM menghentikannya untuk sementara.</Banner>}

      <section className={css.section} aria-label="Kirim foto">
        <button type="button" className={portal.albumButton} onClick={() => setChoosing(true)} aria-haspopup="dialog">
          <span className={portal.albumText}><span className={portal.albumSub}>Masuk ke album</span><span className={portal.albumTitle}>{album && albumName(album)}</span></span>
          <span className={portal.change}>Ganti<ChevronRight aria-hidden /></span>
        </button>
        <Button block icon={<ImagePlus />} disabled={!ready} onClick={() => input.current?.click()}>Pilih foto</Button>
        <input ref={input} type="file" accept="image/*" multiple hidden data-testid="pilih-foto" onChange={event => { const list = Array.from(event.target.files ?? []); event.target.value = ""; choose(list); }} />
        <p className={css.quiet}>Bisa banyak foto sekaligus. Peserta langsung melihatnya di Momen, Galeri, tab Fotografer.</p>
      </section>

      {total > 0 && !going && <Banner tone="success">{`${total} foto terkirim. Peserta sudah bisa melihatnya.`}</Banner>}
      {going && <section className={css.section} aria-labelledby="mw-kirim">
        <SectionHeader title={<span id="mw-kirim">{active ? "Sedang dikirim" : "Ada yang belum terkirim"}</span>} />
        <ProgressBar value={counts.selesai} max={total} label="Foto terkirim" valueText={`${counts.selesai} dari ${total} foto`} thin />
        {active > 0 && <p className={css.quiet}>Kamu boleh membuka layar lain. Jangan tutup aplikasinya dulu.</p>}
        {counts.gagal > 1 && <Button variant="tonal" size="m" icon={<RotateCcw />} onClick={() => uploader?.retry()}>{`Coba lagi ${counts.gagal} foto`}</Button>}
        <ul className={portal.queue} aria-label="Foto yang dikirim">
          {rows.map(item => <QueueRow key={item.id} item={item} onRetry={() => uploader?.retry(item.id)} onRemove={() => uploader?.remove(item.id)} />)}
        </ul>
        {total > rows.length && <p className={css.quiet}>{`Dan ${total - rows.length} foto lain.`}</p>}
      </section>}

      <section className={css.section} aria-labelledby="mw-terkirim">
        <SectionHeader title={<span id="mw-terkirim">{all ? "Foto dari tim" : "Fotomu di Galeri"}{sent.total ? ` (${sent.total})` : ""}</span>} />
        {sent.items.length ? <ul className={portal.photos}>
          {sent.items.map(photo => <li key={photo.id}>
            <button type="button" className={portal.tile} onClick={() => setViewing(photo)} aria-label={`Buka foto ${photo.album.title}, jam ${clock(photo.takenAt)}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
              {photo.urls.tile && <img src={photo.urls.tile} alt="" loading="lazy" decoding="async" />}
            </button>
          </li>)}
        </ul> : <EmptyState icon={Images} title="Belum ada foto" size="s">{all ? "Foto yang dikirim tim muncul di sini." : "Foto yang kamu kirim muncul di sini."}</EmptyState>}
        {sent.next && <Button block variant="text" loading={more} loadingLabel="Memuat" onClick={() => void loadMore()}>Muat lagi</Button>}
        {sent.items.length > 0 && <Button block variant="secondary" icon={<Images />} href={mainWamPath.gallery("fotografer")}>Lihat seperti peserta</Button>}
      </section>
    </ScreenContent>

    <AlbumSheet open={choosing} onClose={() => setChoosing(false)} choices={choices} value={album?.key ?? ""} onPick={setPicked} />
    <ConfirmDialog open={asking} title={`Kirim ${files.length} foto?`} body={`Masuk ke album ${album ? albumName(album) : ""}. Semua peserta langsung bisa melihat dan menyimpannya.`} confirmLabel="Kirim"
      onCancel={() => setAsking(false)} onConfirm={() => void sendAll()} />
    <Sheet open={!!viewing && !removing} onClose={() => setViewing(null)} title={viewing?.album.title ?? ""} subtitle={viewing ? `Diambil ${shortDate(wibDate(viewing.takenAt))}, jam ${clock(viewing.takenAt)}` : undefined}>
      {viewing && <div className={portal.preview}>
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage address */}
        <img className={portal.previewImg} src={viewing.urls.medium ?? viewing.urls.tile ?? ""} alt="Foto yang sudah dikirim" />
        <Button variant="danger-outline" icon={<Trash2 />} block onClick={() => setRemoving(true)}>Hapus dari Galeri</Button>
      </div>}
    </Sheet>
    <ConfirmDialog open={removing} tone="danger" icon={<Trash2 />} title="Hapus foto ini?" body="Peserta tidak bisa melihatnya lagi. Foto di HP pengirim tidak ikut terhapus." confirmLabel="Hapus" busy={busy} busyLabel="Menghapus"
      onCancel={() => setRemoving(false)} onConfirm={() => void remove()} />
  </>;
}
