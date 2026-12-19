"use client";

import { useState } from "react";
import { Chip, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { Dialog, IkonAksi, simpanTiruan, useTos } from "../bersama/Kerangka";
import { BUKTI_AWAL, HITUNGAN_BUKTI, type Bukti, type StatusBukti } from "./data-lokal";
import { FotoBukti, KosongKartu } from "./Lokal";
import { KerangkaMisi } from "./MisiBersama";
import { tokoMisi, useMisi } from "./toko";
import m from "./misi.module.css";

/*
 * [65236] Admin · Misi · Semua bukti: saring per status, hapus bukti. Angka saring dari desain (31 bukti),
 * enam baris contoh tampil; angka ikut berubah bila contoh disetujui, ditolak, atau dihapus.
 */

type Saring = "menunggu" | "semua" | "ditolak" | "disetujui";
const STATUS_SARING: Record<Exclude<Saring, "semua">, StatusBukti> = { menunggu: "perlu", ditolak: "ditolak", disetujui: "disetujui" };
const CHIP: Record<StatusBukti, { nada: "sukses" | "bahaya" | "peringatan"; label: string }> = {
  disetujui: { nada: "sukses", label: "Disetujui" },
  ditolak: { nada: "bahaya", label: "Ditolak" },
  perlu: { nada: "peringatan", label: "Perlu ditinjau" },
};

const hitung = (d: Bukti[], st: StatusBukti) => d.filter((b) => b.status === st).length;

export function MisiSemuaBukti(_: PropsLayar) {
  const s = useMisi();
  const [tos, tampilkanTos] = useTos();
  const [saring, setSaring] = useState<Saring>("semua");
  const [hapus, setHapus] = useState<Bukti | null>(null);
  const [memuat, setMemuat] = useState(false);

  const selisih = (st: StatusBukti) => hitung(s.bukti, st) - hitung(BUKTI_AWAL, st);
  const angka: Record<Saring, number> = {
    menunggu: HITUNGAN_BUKTI.menunggu + selisih("perlu"),
    semua: HITUNGAN_BUKTI.semua + (s.bukti.length - BUKTI_AWAL.length),
    ditolak: HITUNGAN_BUKTI.ditolak + selisih("ditolak"),
    disetujui: HITUNGAN_BUKTI.disetujui + selisih("disetujui"),
  };
  const tampil = saring === "semua" ? s.bukti : s.bukti.filter((b) => b.status === STATUS_SARING[saring]);
  const label: Record<Saring, string> = { menunggu: "Menunggu", semua: "Semua", ditolak: "Ditolak", disetujui: "Disetujui" };

  async function konfirmasi() {
    if (!hapus) return;
    setMemuat(true);
    await simpanTiruan();
    setMemuat(false);
    tokoMisi.atur((st) => ({ ...st, bukti: st.bukti.filter((b) => b.id !== hapus.id), tinjauan: st.tinjauan.filter((t) => t.id !== hapus.tinjau) }));
    tampilkanTos("Bukti dihapus.");
    setHapus(null);
  }

  return (
    <KerangkaMisi>
      <div className={m.saring} role="group" aria-label="Saring bukti">
        {(["menunggu", "semua", "ditolak", "disetujui"] as Saring[]).map((x) => (
          <Chip key={x} terpilih={saring === x} onClick={() => setSaring(x)}>{label[x]} · {angka[x]}</Chip>
        ))}
      </div>
      {tampil.length === 0 ? (
        <KosongKartu ikon="images" judul="Tidak ada bukti di saringan ini" isi="Pilih saringan lain untuk melihat bukti yang sudah masuk." />
      ) : (
        <div className={m.daftar}>
          {tampil.map((b) => (
            <div key={b.id} className={m.bukti}>
              <FotoBukti lebar={96} tinggi={72} posisi={b.posisiFoto} alt={`Foto bukti ${b.judul}`} />
              <div className={m.buktiTeks}>
                <h3 className={m.barisJudul}>{b.judul}</h3>
                <p className={m.meta}>{b.info}</p>
                {b.status === "ditolak" && b.alasan ? <p className={m.meta}>Alasan: {b.alasan}</p> : null}
              </div>
              <div className={m.buktiKanan}>
                <Chip nada={CHIP[b.status].nada}>{CHIP[b.status].label}</Chip>
                <IkonAksi ikon="trash" label={`Hapus bukti ${b.judul}, ${b.info}`} onClick={() => setHapus(b)} />
              </div>
            </div>
          ))}
        </div>
      )}
      <Dialog
        terbuka={!!hapus}
        onTutup={() => setHapus(null)}
        judul="Hapus bukti?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol>
            <Tombol varian="danger" memuat={memuat} onClick={konfirmasi}>Hapus bukti</Tombol>
          </>
        }
      >
        {hapus ? <p>Foto {hapus.judul} dari {hapus.info.split(" · ")[0]} keluar dari daftar bukti. Poin yang sudah masuk tidak berubah.</p> : null}
      </Dialog>
      {tos}
    </KerangkaMisi>
  );
}
