import { GoldMark } from "./Ornament";
import { UploadQr } from "./UploadQr";
import css from "./frame.module.css";

/**
 * A photo from an album with its signature (10 Dec 2026, no frame): the photo whole and large, a small gold signature in its
 * lower-left corner (the horse, the album's title and line, e.g. "A Thousand Wishes · Christmas Tree Lighting 2026"), so between
 * other TV slides people still see where it comes from without it covering the photo. Around a photo that does not fill the
 * screen: the same photo, blurred and dimmed, never a frame or bars. `fill`: as large as its parent (a TV slide); else 16:9.
 * Sized from the slide (container units), so it reads the same on any screen.
 */
export function SignedPhoto({ src, sign, alt = "", fill = false, upload }: {
  src: string; sign: { title: string; line: string }; alt?: string; fill?: boolean;
  /** A small QR in the slide's lower-right corner to send a photo to the same album (11 Dec 2026). */
  upload?: { path: string; label: string } | null;
}) {
  return <figure className={css.slide} data-fill={fill || undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element -- the photo itself, blurred behind */}
    <img src={src} alt="" aria-hidden className={css.backdrop} referrerPolicy="no-referrer" />
    <span className={css.photoBox}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a photo from the album, shown whole */}
      <img src={src} alt={alt} className={css.photo} referrerPolicy="no-referrer" />
      <span className={css.sign}>
        <GoldMark className={css.mark} />
        <span className={css.signText}>
          <span className={css.title}>{sign.title}</span>
          {sign.line && <span className={css.script}>{sign.line}</span>}
        </span>
      </span>
    </span>
    {upload && <UploadQr path={upload.path} label={upload.label} />}
  </figure>;
}
