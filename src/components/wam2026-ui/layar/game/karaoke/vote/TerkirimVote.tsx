"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cariOrang, VOTE_INFO, VOTE_KOSTUM } from "../../../../data";
import { app } from "../../../rute";
import { gayaBersama as b, KartuTerkirim, PenghitungSuara, TopBarGame } from "../bersama";
import { POLA, TEKS_VOTE } from "../teks-lokal";
import { bacaPilihanVote } from "./PilihSatuOrang";

/* 108913 Vote P06 Terkirim rahasia: nama pilihan, Ubah pilihan, hitungan suara masuk 39 dari 60. */
export function TerkirimVote() {
  const router = useRouter();
  const [pilih, setPilih] = useState<string>(VOTE_KOSTUM.pilihanYoga.idOrang);
  useEffect(() => setPilih(bacaPilihanVote()), []);
  const v = VOTE_KOSTUM;
  return (
    <div className={b.layar}>
      <TopBarGame judul={VOTE_INFO.judul} />
      <div className={b.isi}>
        <KartuTerkirim
          judul={TEKS_VOTE.terkirim}
          isi={TEKS_VOTE.kamuMemilih(cariOrang(pilih).panggilan)}
          tombol={TEKS_VOTE.ubah}
          onUbah={() => router.push(app(POLA.vote))}
          batas={TEKS_VOTE.batas}
        />
        <PenghitungSuara
          eyebrow="SUARA MASUK"
          masuk={v.pilihanYoga.suaraSesudah}
          dari={v.pemilih}
          satuan={TEKS_VOTE.satuanPeserta(v.pemilih)}
          catatan={TEKS_VOTE.hasilMc}
        />
      </div>
    </div>
  );
}
