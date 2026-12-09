"use client";

import { useRef, useState, type ChangeEvent, type CSSProperties, type MouseEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { CARD_SLOTS, type CardLayout, type CardTheme, type TvPhoto } from "@/lib/hosting/card";
import { fitPhoto } from "@/lib/hosting/photo-fit";
import { errorText } from "@/components/pra-wam/api";
import type { PhotoUpload } from "./sync";
import css from "./hosting.module.css";

const PHOTO_MOST = 12 * 1024 * 1024;

/**
 * The photos of a signage card: one tile per slot, in the slot's own shape, showing exactly how the
 * photo will be cut. A photo is fitted when it is chosen (turned upright, made light, its main point
 * found); tapping a photo moves the point that stays in view if the automatic one is wrong.
 */
/** `upload`: where the real app keeps the photo (the server); without it the prototype keeps the picture in memory. */
export function CardPhotos({ theme, layout, photos, upload, onChange }: { theme: CardTheme; layout: CardLayout; photos: TvPhoto[]; upload?: PhotoUpload; onChange(photos: TvPhoto[]): void }) {
  const slots = CARD_SLOTS[theme][layout];
  const picker = useRef<HTMLInputElement>(null);
  const target = useRef(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const put = (index: number, photo: TvPhoto | undefined) => {
    const next = slots.map((_, at): TvPhoto => (at === index ? photo : photos[at]) ?? { src: "", x: 50, y: 50 });
    while (next.length && !next[next.length - 1].src) next.pop();
    onChange(next);
  };
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setNote("Pilih berkas gambar (JPG, PNG, atau WebP)."); return; }
    if (file.size > PHOTO_MOST) { setNote("Fotonya terlalu besar. Pilih yang di bawah 12 MB."); return; }
    setBusy(true); setNote("");
    let fitted: Awaited<ReturnType<typeof fitPhoto>>;
    try { fitted = await fitPhoto(file); } catch { setNote("Foto ini tidak bisa dibaca. Coba foto lain."); setBusy(false); return; }
    try {
      const kept = upload ? await upload(fitted.blob) : { src: fitted.src, soft: fitted.soft };
      put(target.current, { src: kept.src, x: fitted.x, y: fitted.y });
      if (kept.soft) setNote("Fotonya agak kecil, hasilnya bisa kurang tajam di TV. Foto yang lebih besar lebih baik.");
    } catch (problem) {
      setNote(errorText(problem));
    } finally { setBusy(false); }
  };
  const aim = (index: number, event: MouseEvent<HTMLButtonElement>) => {
    const photo = photos[index];
    if (!photo?.src) return;
    const box = event.currentTarget.getBoundingClientRect();
    put(index, { ...photo, x: Math.round(Math.min(100, Math.max(0, (event.clientX - box.left) / box.width * 100))), y: Math.round(Math.min(100, Math.max(0, (event.clientY - box.top) / box.height * 100))) });
  };
  return <div className={css.photoField}>
    <span>Foto kartu</span>
    <input ref={picker} className="sr-only" type="file" accept="image/*" aria-label="Pilih foto kartu" onChange={choose} />
    <div className={css.cardPhotos} data-count={slots.length}>
      {slots.map((slot, index) => {
        const photo = photos[index];
        const filled = Boolean(photo?.src);
        return <div key={index} className={css.cardPhoto} style={{ "--ratio": `${slot.w} / ${slot.h}`, "--grow": slot.w } as CSSProperties}>
          {filled
            ? <button type="button" className={css.cardPhotoShot} onClick={event => aim(index, event)} aria-label={`Foto ${index + 1}: ketuk untuk memilih bagian yang tetap terlihat`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt="" style={{ objectPosition: `${photo.x}% ${photo.y}%` }} />
              <i style={{ left: `${photo.x}%`, top: `${photo.y}%` }} aria-hidden />
            </button>
            : <button type="button" className={css.cardPhotoEmpty} onClick={() => { target.current = index; picker.current?.click(); }} disabled={busy}><ImagePlus size={20} aria-hidden /><span>Foto {index + 1}</span></button>}
          {filled && <div className={css.cardPhotoActions}>
            <button type="button" onClick={() => { target.current = index; picker.current?.click(); }} disabled={busy}>Ganti</button>
            <button type="button" onClick={() => put(index, undefined)} aria-label={`Hapus foto ${index + 1}`}><Trash2 size={15} aria-hidden /></button>
          </div>}
        </div>;
      })}
    </div>
    <small>{note || (busy ? (upload ? "Menyiapkan dan menyimpan foto…" : "Menyesuaikan foto…") : "Foto dipotong otomatis mengikuti bentuk kartu. Ketuk foto untuk menggeser bagian yang dipertahankan.")}</small>
  </div>;
}
