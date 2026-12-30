"use client";

import { useEffect, useId, useState } from "react";
import { Film, ImagePlus, Trash2, Upload } from "lucide-react";
import { buttonClass, ConsoleButton } from "@/components/console";
import { AdminApiError, adminRequest, errorMessage } from "@/components/admin/shared/api";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import {
  fileSizeLabel, WRAPPED_POSTER_TYPES, WRAPPED_VIDEO_TYPES, wrappedVideoStartSchema,
  type VideoSlot, type WrappedMediaView, type WrappedVideoAdmin, type WrappedVideoPart,
} from "@/lib/main-wam/wrapped";
import { mainWamAdminApi } from "@/lib/routes";
import isi from "../isi/isi.module.css";
import css from "./kiriman.module.css";

/*
 * Kiriman spesial → the Wrapped card → Video penutup BOD: the video on Wrapped's last slide ("Someone wants to say
 * hi") and an optional cover. Upload, see what is there (name, size, a player), replace, remove. The file goes
 * straight to private storage (the server signs its type and size first, then checks it); see src/lib/main-wam/wrapped.ts.
 * The Undangan card has the same slot for its opening video (30 Dec 2026), without a cover: it plays from the tap on the envelope.
 */

const WORDS: Record<VideoSlot, { title: string; name: string; hint: string; empty: string; removeTitle: string; removeBody: string }> = {
  wrapped: {
    title: "Video penutup BOD", name: "video penutup BOD",
    hint: "Diputar di slide terakhir Wrapped, setelah tulisan Someone wants to say hi. MP4 atau WebM, paling besar 300 MB.",
    empty: "Sampai video diunggah, peserta melihat tulisan Video segera hadir.",
    removeTitle: "Hapus video penutup?", removeBody: "Video dan gambar sampulnya dihapus dari penyimpanan. Sampai ada video baru, peserta melihat tulisan Video segera hadir.",
  },
  undangan: {
    title: "Video pembuka undangan", name: "video undangan",
    hint: "Diputar setelah peserta mengetuk Buka undangan. Di 7 detik terakhir, aplikasi menulis nama tiap peserta, waktu, dan tempat, jadi pakai video tanpa tulisan di bagian itu. Tegak 9:16, MP4 atau WebM, paling besar 40 MB.",
    empty: "Tanpa video, Buka undangan langsung menampilkan undangannya.",
    removeTitle: "Hapus video undangan?", removeBody: "Video dihapus dari penyimpanan. Sampai ada video baru, Buka undangan langsung menampilkan undangannya.",
  },
};

const VIDEO_ACCEPT = Object.keys(WRAPPED_VIDEO_TYPES).join(",");
const POSTER_ACCEPT = Object.keys(WRAPPED_POSTER_TYPES).join(",");
const TYPE_LABEL: Record<string, string> = { "video/mp4": "MP4", "video/webm": "WebM", "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" };
const day = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** One file: the server agrees a key and size, the browser stores it, the server checks it and uses it. */
async function uploadWrappedMedia(slot: VideoSlot, part: WrappedVideoPart, file: File, onProgress: (share: number) => void): Promise<{ state: WrappedVideoAdmin; message: string }> {
  const checked = wrappedVideoStartSchema.safeParse({ ...(slot === "wrapped" ? {} : { slot }), part, mime: file.type, size: file.size, name: file.name.slice(0, 160) || (part === "video" ? "video" : "sampul") });
  if (!checked.success) throw new AdminApiError(checked.error.issues[0]?.message ?? "Berkas tidak bisa dipakai.");
  const agreed = checked.data;
  const start = await adminRequest<{ key: string; uploadUrl: string; token: string }>(mainWamAdminApi.wrappedVideoStart, { method: "POST", body: JSON.stringify(agreed) });
  const problem = putProblem(await putFile(start.data!.uploadUrl, file, agreed.mime, share => onProgress(Math.min(share, 0.99))));
  if (problem) throw new AdminApiError(problem);
  onProgress(1);
  const done = await adminRequest<WrappedVideoAdmin>(mainWamAdminApi.wrappedVideoConfirm, { method: "POST", body: JSON.stringify({ ...agreed, key: start.data!.key, token: start.data!.token }) });
  return { state: done.data!, message: done.message || "Tersimpan." };
}

export function WrappedVideoSlot({ video, slot = "wrapped", preview = false, onChange }: {
  video: WrappedVideoAdmin | null | undefined; slot?: VideoSlot; preview?: boolean; onChange: (next: WrappedVideoAdmin) => void;
}) {
  const id = useId();
  const words = WORDS[slot];
  const [busy, setBusy] = useState<WrappedVideoPart | "hapus" | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  // A 300 MB upload takes a while: closing the tab in the middle would lose it.
  const uploading = busy === "video" || busy === "poster";
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  async function upload(part: WrappedVideoPart, file: File) {
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang diunggah.", bad: false }); return; }
    setBusy(part); setProgress(0); setMessage(null);
    try {
      const { state, message: text } = await uploadWrappedMedia(slot, part, file, setProgress);
      onChange(state);
      setMessage({ text, bad: false });
    } catch (error) {
      setMessage({ text: errorMessage(error), bad: true });
    } finally { setBusy(null); setProgress(null); }
  }

  async function remove(part: WrappedVideoPart) {
    const ok = await confirm(part === "video"
      ? { title: words.removeTitle, body: words.removeBody, confirmLabel: "Hapus video", danger: true }
      : { title: "Hapus gambar sampul?", body: "Videonya tetap terpasang. Sebelum diputar, peserta melihat bingkai pertama video.", confirmLabel: "Hapus sampul", danger: true });
    if (!ok) return;
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang dihapus.", bad: false }); return; }
    setBusy("hapus"); setMessage(null);
    try {
      const done = await adminRequest<WrappedVideoAdmin>(mainWamAdminApi.wrappedVideoPart(part, slot), { method: "DELETE" });
      onChange(done.data!);
      setMessage({ text: done.message || "Dihapus.", bad: false });
    } catch (error) {
      setMessage({ text: errorMessage(error), bad: true });
    } finally { setBusy(null); }
  }

  const head = <div className={css.videoHead}>
    <h3 id={`${id}-title`}>{words.title}</h3>
    {video && <span className={`${css.status} ${video.video ? css.status_terkirim : css.status_draf}`}>{video.video ? "Terpasang" : "Belum ada"}</span>}
  </div>;

  if (!video) return <section className={css.video} aria-labelledby={`${id}-title`}>
    {head}
    <p className={isi.hint} role="alert">Status video belum dapat dimuat. Muat ulang halaman ini.</p>
  </section>;

  const locked = !video.storage || busy !== null;
  const picker = (part: WrappedVideoPart, label: string, name: string) => <label className={`${isi.fileInput} ${buttonClass(part === "video" && !video.video ? "primary" : "secondary")}`} aria-disabled={locked}>
    {part === "video" ? <Upload size={16} aria-hidden /> : <ImagePlus size={16} aria-hidden />}{busy === part ? "Mengunggah" : label}
    <input type="file" accept={part === "video" ? VIDEO_ACCEPT : POSTER_ACCEPT} disabled={locked} aria-label={name}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(part, file); }} />
  </label>;

  return <section className={css.video} aria-labelledby={`${id}-title`}>
    {head}
    <p className={isi.hint}>{words.hint}</p>
    {!video.storage && <p className={isi.hint} role="note">Penyimpanan berkas belum disiapkan, jadi video belum bisa diunggah. Hubungi tim CoE.</p>}

    {video.video
      ? <>
        <video className={css.videoPreview} data-slot={slot} src={video.video.src} poster={video.poster?.src} controls playsInline preload="metadata" width={640} height={360}
          aria-label={`Pratinjau ${words.name}`} />
        <FileRow icon={<Film size={24} aria-hidden />} file={video.video}>
          {picker("video", "Ganti video", `Ganti ${words.name}`)}
          <ConsoleButton disabled={busy !== null} icon={<Trash2 size={16} aria-hidden />} onClick={() => void remove("video")}>Hapus video</ConsoleButton>
        </FileRow>
        {slot === "wrapped" && <FileRow icon={video.poster
          // eslint-disable-next-line @next/next/no-img-element -- a private file through a short-lived address
          ? <img className={isi.thumb} src={video.poster.src} alt="Gambar sampul video" width={72} height={54} />
          : <ImagePlus size={24} aria-hidden />}
          file={video.poster} empty="Belum ada gambar sampul" emptyHint="Opsional. Tampil sebelum video diputar. JPG, PNG, atau WebP, paling besar 4 MB.">
          {picker("poster", video.poster ? "Ganti sampul" : "Unggah sampul", video.poster ? "Ganti gambar sampul video" : "Unggah gambar sampul video")}
          {video.poster && <ConsoleButton disabled={busy !== null} icon={<Trash2 size={16} aria-hidden />} onClick={() => void remove("poster")}>Hapus sampul</ConsoleButton>}
        </FileRow>}
      </>
      : <FileRow icon={<Film size={24} aria-hidden />} file={null} empty="Belum ada video" emptyHint={words.empty}>
        {picker("video", "Unggah video", `Unggah ${words.name}`)}
      </FileRow>}

    {progress !== null && <div className={css.uploading}>
      <div className={css.openedHead}><span>{busy === "video" ? "Mengunggah video. Jangan tutup halaman ini." : "Mengunggah gambar sampul."}</span><b>{Math.round(progress * 100)}%</b></div>
      <div className={css.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Kemajuan unggahan"><span style={{ width: `${Math.round(progress * 100)}%` }} /></div>
    </div>}
    {message && <p className={message.bad ? css.bad : css.ok} role={message.bad ? "alert" : "status"}>{message.text}</p>}
    {confirmDialog}
  </section>;
}

function FileRow({ icon, file, empty, emptyHint, children }: {
  icon: React.ReactNode; file: WrappedMediaView | null; empty?: string; emptyHint?: string; children: React.ReactNode;
}) {
  return <div className={isi.file}>
    {icon}
    <span className={`${isi.fileName} ${css.fileName}`}>
      <strong>{file ? file.name : empty}</strong>
      <small>{file ? `${fileSizeLabel(file.size)} · ${TYPE_LABEL[file.mime] ?? file.mime} · diunggah ${day(file.uploadedAt)}` : emptyHint}</small>
    </span>
    {children}
  </div>;
}
