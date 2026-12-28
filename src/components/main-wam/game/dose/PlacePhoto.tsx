import css from "./dose.module.css";

/** Where a mission or a ride is: the attraction's photo, its name (unless the sheet already says it) and what one does there. */
export function PlacePhoto({ src, name, about, named = true }: { src: string | null; name: string; about?: string; named?: boolean }) {
  return (
    <figure className={css.place}>
      {/* A private photo behind a short-lived storage address: a plain <img> (next/image would fetch it through the optimizer). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt={`Foto ${name}`} width={800} height={600} decoding="async" />}
      {(named || about) && <figcaption>{named && <b>{name}</b>}{about && <span>{about}</span>}</figcaption>}
    </figure>
  );
}
