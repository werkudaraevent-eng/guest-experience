"use client";

import { GAME_DAN_MISI_PANITIA, type ButirMenu } from "../../../data/peran";
import type { IconName } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisTautan, Bilah } from "./Bagian";
import type { NamaIkonLokal } from "./ikon-lokal";
import s from "./panitia-inti.module.css";

/* Frame 124033 "Panitia · Game dan misi" (halaman 29): pintu ke tinjauan dan kendali game milik agen lain. */

type Tujuan = { href: string; ikon?: IconName; lokal?: NamaIkonLokal };

const TUJUAN: Record<string, Tujuan> = {
  "Persetujuan Misi": { href: RP.misi, ikon: "check-circle" },
  "Night Bingo": { href: RP.tinjauBingo, lokal: "list-checks" },
  "Wahana Jatim Park 1": { href: RP.tinjauWahana, ikon: "camera" },
  "Guess the Spot": { href: RP.kendaliSpot, ikon: "map-pin" },
  "Karaoke Battle": { href: RP.kendaliKaraoke, ikon: "megaphone" },
  Vote: { href: RP.kendaliVote, ikon: "users-three" },
  Kuis: { href: RP.kendaliKuis, ikon: "timer" },
  "Finalisasi Award Night": { href: RP.finalisasiAward, ikon: "trophy" },
};

function Grup({ judul, butir }: { judul: string; butir: readonly ButirMenu[] }) {
  return (
    <section className={s.grup} aria-label={judul}>
      <h2 className={s.kicker}>{judul.toUpperCase()}</h2>
      <div className={`${s.kartu} ${s.daftar}`}>
        {butir.map((b) => {
          const t = TUJUAN[b.judul];
          return <BarisTautan key={b.judul} href={app(t.href)} ikon={t.ikon} lokal={t.lokal} nada="lembut" judul={b.judul} keterangan={b.keterangan} />;
        })}
      </div>
    </section>
  );
}

export function GameDanMisi() {
  const g = GAME_DAN_MISI_PANITIA;
  return (
    <div className={s.layar} data-atas="rapat">
      <Bilah judul="Game dan misi" kembaliKe={app(RP.hub)} />
      <p className={s.teksInfo}>{g.teks}</p>
      <Grup judul="Perlu ditinjau" butir={g.perluDitinjau} />
      <Grup judul="Kendali game" butir={g.kendaliGame} />
      <Grup judul="Akhir acara" butir={g.akhirAcara} />
    </div>
  );
}
