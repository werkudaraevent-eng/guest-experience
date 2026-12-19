"use client";

import { useEffect, useRef, useState } from "react";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import type { KirimanTinjau, StatusSyarat } from "./data-lokal";
import { FotoBukti, Isian, KosongKartu } from "./Lokal";
import { KerangkaMisi, TEKS_TINJAUAN } from "./MisiBersama";
import { setujuiKiriman, tolakKiriman, useMisi } from "./toko";
import m from "./misi.module.css";

/*
 * [64948] Admin · Misi · Tinjauan: antrean foto yang ragu. Setujui menambah poin kelompok di Peringkat;
 * Tolak butuh alasan (65063, ?keadaan=tolak membuka form di kiriman kedua). ?keadaan=kosong: 65183.
 */

const CHIP_SYARAT: Record<StatusSyarat, { nada: "sukses" | "bahaya" | "netral"; label: string }> = {
  terpenuhi: { nada: "sukses", label: "Terpenuhi" },
  belum: { nada: "bahaya", label: "Belum" },
  dinilai: { nada: "netral", label: "Dinilai pemeriksa" },
};

function KartuTinjau({ k, contohAlasan, tolakTerbuka, onBukaTolak, onTutupTolak, onSetujui, onTolak }: {
  k: KirimanTinjau; contohAlasan: boolean; tolakTerbuka: boolean; onBukaTolak: () => void; onTutupTolak: () => void; onSetujui: () => Promise<void>; onTolak: (alasan: string) => Promise<void>;
}) {
  const [alasan, setAlasan] = useState("");
  // 65063: contoh alasan dari desain saat dibuka lewat ?keadaan=tolak.
  const [contohLalu, setContohLalu] = useState(false);
  if (contohAlasan !== contohLalu) {
    setContohLalu(contohAlasan);
    if (contohAlasan) setAlasan("Foto kurang jelas, wajah di belakang tertutup.");
  }
  const [galat, setGalat] = useState("");
  const [memuat, setMemuat] = useState<"setuju" | "tolak" | null>(null);

  async function kirimTolak() {
    if (!alasan.trim()) { setGalat("Tulis alasan penolakan."); return; }
    setGalat("");
    setMemuat("tolak");
    await onTolak(alasan.trim());
    setMemuat(null);
  }
  async function setujui() {
    setMemuat("setuju");
    await onSetujui();
    setMemuat(null);
  }

  return (
    <article className={m.kartuTinjau} aria-label={`${k.judul}, ${cariKelompok(k.kelompok).nama}`}>
      <FotoBukti lebar={220} tinggi={165} posisi={k.posisiFoto} alt={`Foto kiriman ${k.judul}`} />
      <div className={m.tinjauIsi}>
        <div className={m.tinjauKepala}>
          <h2 className={`${teks.heading2} ${m.tinjauJudul}`}>{k.judul}</h2>
          <Chip nada="primary">{k.poin} poin</Chip>
          <Chip nada="peringatan">Perlu ditinjau</Chip>
          {k.otomatisMomen ? <Chip>Otomatis dari Momen</Chip> : null}
        </div>
        <p className={m.meta}>{k.info}</p>
        <h3 className={m.tinjauSub}>Syarat dan hasil pemeriksaan otomatis</h3>
        {k.syarat.map((s) => (
          <div key={s.teks} className={m.syarat}>
            <Chip nada={CHIP_SYARAT[s.status].nada}>{CHIP_SYARAT[s.status].label}</Chip>
            <span>{s.teks}</span>
          </div>
        ))}
        <p className={m.meta}>{k.ditandai}</p>
        <p className={m.meta}>{k.pemeriksa}</p>
        {tolakTerbuka ? (
          <div className={m.formTolak}>
            <Isian className={m.formTolakIsian} label="Alasan penolakan, dibaca peserta" multibaris maks={300} value={alasan} onUbah={setAlasan} galat={galat} autoFocus />
            <div className={m.formTolakTombol}>
              <Tombol memuat={memuat === "tolak"} onClick={kirimTolak}>Tolak</Tombol>
              <Tombol varian="secondary" onClick={onTutupTolak}>Batal</Tombol>
            </div>
          </div>
        ) : (
          <div className={m.tombolBaris}>
            <Tombol memuat={memuat === "setuju"} onClick={setujui}>Setujui</Tombol>
            <Tombol varian="secondary" onClick={onBukaTolak}>Tolak</Tombol>
          </div>
        )}
      </div>
    </article>
  );
}

export function MisiTinjauan(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const s = useMisi();
  const [tos, tampilkanTos] = useTos();
  const [tolak, setTolak] = useState<string | null>(null);
  const gagalBerikut = useRef(false);

  useEffect(() => {
    gagalBerikut.current = keadaan === "gagal-simpan";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); efek ini juga mengisi ref gagalBerikut
    if (keadaan === "tolak") setTolak("t2");
  }, [keadaan]);

  const antrean = keadaan === "kosong" ? [] : s.tinjauan;

  async function coba(): Promise<boolean> {
    const gagal = gagalBerikut.current;
    gagalBerikut.current = false;
    try { await simpanTiruan(gagal); return true; } catch { tampilkanTos("Keputusan belum tersimpan. Coba lagi.", true); return false; }
  }

  return (
    <KerangkaMisi>
      {antrean.length === 0 ? (
        <KosongKartu ikon="check-circle" judul="Tidak ada foto yang menunggu tinjauan" isi="Foto baru yang belum pasti akan muncul di sini." />
      ) : (
        <>
          <p className={m.paragraf}>{TEKS_TINJAUAN}</p>
          <div className={m.antrean}>
            {antrean.map((k) => (
              <KartuTinjau
                key={k.id}
                k={k}
                contohAlasan={keadaan === "tolak" && k.id === "t2"}
                tolakTerbuka={tolak === k.id}
                onBukaTolak={() => setTolak(k.id)}
                onTutupTolak={() => setTolak(null)}
                onSetujui={async () => {
                  if (!(await coba())) return;
                  setujuiKiriman(k.id);
                  tampilkanTos(`Disetujui. ${k.poin} poin masuk ke Kelompok ${cariKelompok(k.kelompok).nama}.`);
                }}
                onTolak={async (alasan) => {
                  if (!(await coba())) return;
                  tolakKiriman(k.id, alasan);
                  setTolak(null);
                  tampilkanTos(`Ditolak. Kelompok ${cariKelompok(k.kelompok).nama} menerima alasannya.`);
                }}
              />
            ))}
          </div>
        </>
      )}
      {tos}
    </KerangkaMisi>
  );
}
