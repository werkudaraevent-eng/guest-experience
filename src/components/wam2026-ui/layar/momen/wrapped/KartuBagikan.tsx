import { KARTU_BAGIKAN } from "../../../data/wrapped";
import { ASET_WRAPPED } from "./lokal";
import s from "./wrapped.module.css";

/**
 * Kartu bagikan 9:16 (frame 12136, 405 x 720). Ukuran teks mengikuti lebar kartu (unit kontainer),
 * jadi kartu yang sama dipakai penuh dan sebagai pratinjau kecil di sheet 12153.
 */
export function KartuBagikan({ kecil }: { kecil?: boolean }) {
  return (
    <div className={kecil ? `${s.bagikanWadah} ${s.bagikanKecil}` : s.bagikanWadah}>
      <figure className={s.bagikan} aria-label={`Kartu WAM Wrapped ${KARTU_BAGIKAN.nama}`}>
        <img className={s.bagikanGambar} src={ASET_WRAPPED.kartuBagikan} alt="" width={405} height={876} />
        <span className={s.bagikanScrim} aria-hidden />
        <div className={s.bagikanIsi}>
          <p className={s.bagikanLabel}>{KARTU_BAGIKAN.label}</p>
          <p className={s.bagikanNama}>{KARTU_BAGIKAN.nama}</p>
          <dl className={s.bagikanAngka}>
            {KARTU_BAGIKAN.angka.map((a) => (
              <div key={a.label}>
                <dt>{a.label}</dt>
                <dd>{a.nilai}</dd>
              </div>
            ))}
          </dl>
        </div>
        <figcaption className={s.bagikanKaki}>{KARTU_BAGIKAN.kaki}</figcaption>
      </figure>
    </div>
  );
}
