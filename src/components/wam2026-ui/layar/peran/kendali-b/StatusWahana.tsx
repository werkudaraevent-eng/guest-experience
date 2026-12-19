"use client";

import { useState } from "react";
import { WAHANA_DAFTAR, WAHANA_TINJAUAN_PANITIA, type Wahana } from "../../../data/game-wahana";
import { teks } from "../../../theme/Tema";
import { Chip, IkonTombol, Sheet, Switch, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { SLOT_WAHANA } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 23 Wahana, panitia. 78904 A02 Status wahana dan slot: jumlah slot (DRAF), pengalihan Science Center,
 * 13 wahana utama dan 1 cadangan dengan saklar Aktif atau Tutup.
 */

const keterangan = (w: Wahana) => w.keterangan ?? `${w.tingkat} · ${w.poin} pt`;

export function StatusWahana() {
  const toast = useToast();
  const [aktif, setAktif] = useState<Record<string, boolean>>(() => Object.fromEntries(WAHANA_DAFTAR.map((w) => [w.id, w.status === "aktif"])));
  const [slot, setSlot] = useState(SLOT_WAHANA.nilai);
  const [ubah, setUbah] = useState(false);
  const [draf, setDraf] = useState(SLOT_WAHANA.nilai);

  const utama = WAHANA_DAFTAR.filter((w) => !w.cadangan);
  const cadangan = WAHANA_DAFTAR.filter((w) => w.cadangan);

  const saklar = (w: Wahana, nyala: boolean) => {
    setAktif((a) => ({ ...a, [w.id]: nyala }));
    toast(nyala ? `${w.nama} aktif dan tampil lagi di layar peserta.` : `${w.nama} ditutup dan hilang dari layar peserta.`, nyala ? "sukses" : "info");
  };
  const simpan = () => {
    setSlot(draf);
    setUbah(false);
    toast(`Jumlah slot jadi ${draf} per wahana untuk tiap kelompok.`);
  };

  const baris = (w: Wahana) => (
    <div key={w.id} className={s.barisWahana}>
      <div>
        <span className={teks.title}>{w.nama}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{keterangan(w)}</span>
      </div>
      <span className={`${teks.bodyS} ${s.status}`} aria-hidden>{aktif[w.id] ? "Aktif" : "Tutup"}</span>
      <Switch nyala={aktif[w.id]} onUbah={(n) => saklar(w, n)} label={`${w.nama}, ${aktif[w.id] ? "Aktif" : "Tutup"}`} />
    </div>
  );

  return (
    <div className={s.layar}>
      <TopBar judul="Status wahana" kembaliKe={app(RP.tinjauWahana)} aksi={<IkonTombol ikon="sliders-horizontal" label="Antrean tinjauan" href={app(RP.tinjauWahana)} />} />
      <div className={s.isi}>
        <section className={s.kartuSlot} aria-label="Jumlah slot">
          <div className={s.slotKepala}>
            <span className={`${teks.kicker} ${s.redup}`}>{SLOT_WAHANA.label}</span>
            <span className={s.draf}>DRAF</span>
          </div>
          <div className={s.slotNilai}>
            <p className={teks.bodyM}>{SLOT_WAHANA.teks(slot)}</p>
            <button type="button" className={s.ubah} onClick={() => { setDraf(slot); setUbah(true); }} aria-label="Ubah jumlah slot">Ubah</button>
          </div>
          <p className={`${teks.bodyS} ${s.redup}`}>{SLOT_WAHANA.keterangan}</p>
        </section>

        <section className={s.pengalihan} role="status">
          <p className={teks.titleS}>{WAHANA_TINJAUAN_PANITIA.pengalihan.judul}</p>
          <p className={teks.bodyS}>{WAHANA_TINJAUAN_PANITIA.pengalihan.teks}</p>
        </section>

        <h2 className={`${teks.heading3} ${s.judulBagian}`}>{utama.length} wahana utama</h2>
        <div className={s.daftar}>{utama.map(baris)}</div>

        <h2 className={`${teks.heading3} ${s.judulBagian}`}>{cadangan.length} cadangan</h2>
        <div className={s.daftar}>{cadangan.map(baris)}</div>

        <p className={`${teks.bodyS} ${s.catatan}`}>{SLOT_WAHANA.catatan}</p>
      </div>

      <Sheet
        terbuka={ubah}
        onTutup={() => setUbah(false)}
        judul="Jumlah slot"
        varian="formulir"
        aksi={<Tombol penuh onClick={simpan}>Simpan jumlah slot</Tombol>}
      >
        <div className={s.sheetIsi}>
          <p className={`${teks.bodyS} ${s.redup}`}>{SLOT_WAHANA.keterangan}</p>
          <div className={s.chipBaris} role="group" aria-label="Slot per wahana">
            {SLOT_WAHANA.pilihan.map((n) => (
              <Chip key={n} terpilih={draf === n} ikon={draf === n ? "check" : undefined} onClick={() => setDraf(n)}>{n} slot</Chip>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
