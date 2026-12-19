"use client";

import { useState } from "react";
import { Tombol } from "../../../ui/dasar";
import { Laci, Pilihan, gayaAdmin as k } from "../bersama/Kerangka";
import { PILIHAN_DETEKSI, PILIHAN_JENIS, PILIHAN_SIAPA, type Deteksi, type JenisMisiAdmin, type MisiAdmin } from "./data-lokal";
import { Centang, Isian } from "./Lokal";
import l from "./laci-misi.module.css";

/*
 * Laci kanan Ubah misi (64316: menandai orang; 64615: lokasi, pose, dan jam) dan Misi baru (isian kosong).
 * Tiap aturan foto adalah centang; isiannya muncul di bawah centang yang nyala.
 */

type Form = {
  judul: string;
  jenisFoto: string;
  poin: string;
  penjelasan: string;
  pakaiLokasi: boolean;
  lokasi: { nama: string; lintang: string; bujur: string; radius: string };
  pakaiTandai: boolean;
  tandai: { jumlah: string; siapa: string; wajib: boolean };
  pakaiPose: boolean;
  pose: { label: string; isi: string };
  pakaiJam: boolean;
  jam: { mulai: string; sampai: string };
  maks: string;
  deteksi: Deteksi;
  tinjauDulu: boolean;
  aktif: boolean;
};

function dariMisi(m: MisiAdmin | null): Form {
  return {
    judul: m?.judul ?? "",
    jenisFoto: "Foto langsung",
    poin: m ? String(m.poin) : "",
    penjelasan: m?.penjelasan ?? "",
    pakaiLokasi: !!m?.lokasi,
    lokasi: m?.lokasi ?? { nama: "", lintang: "", bujur: "", radius: "" },
    pakaiTandai: !!m?.tandai,
    tandai: m?.tandai ?? { jumlah: "", siapa: PILIHAN_SIAPA[0], wajib: true },
    pakaiPose: !!m?.pose,
    pose: m?.pose ?? { label: "", isi: "" },
    pakaiJam: !!m?.jam,
    jam: m?.jam ?? { mulai: "", sampai: "" },
    maks: m?.maks ? String(m.maks) : "",
    deteksi: m?.deteksi ?? "Hanya yang pasti cocok",
    tinjauDulu: m?.tinjauDulu ?? false,
    aktif: m?.aktif ?? true,
  };
}

export type HasilLaci = Omit<MisiAdmin, "id" | "tema" | "selesai" | "menunggu" | "ditolak" | "ringkas" | "akhiranMaks" | "jenis">;

export function LaciMisi({ terbuka, misi, jenis, onTutup, onSimpan }: { terbuka: boolean; misi: MisiAdmin | null; jenis: JenisMisiAdmin; onTutup: () => void; onSimpan: (hasil: HasilLaci) => Promise<boolean> }) {
  const [f, setF] = useState<Form>(() => dariMisi(misi));
  const [galat, setGalat] = useState<{ judul?: string; poin?: string }>({});
  const [memuat, setMemuat] = useState(false);
  const ubah = <K extends keyof Form>(kunci: K, nilai: Form[K]) => setF((x) => ({ ...x, [kunci]: nilai }));

  async function simpan() {
    const g: typeof galat = {};
    if (!f.judul.trim()) g.judul = "Isi nama misi.";
    const poin = Number(f.poin);
    if (!f.poin.trim() || !Number.isInteger(poin) || poin < 30 || poin > 150) g.poin = "Poin antara 30 dan 150.";
    setGalat(g);
    if (g.judul || g.poin) return;
    setMemuat(true);
    const maks = Number(f.maks);
    const ok = await onSimpan({
      judul: f.judul.trim(),
      poin,
      penjelasan: f.penjelasan.trim(),
      aktif: f.aktif,
      tinjauDulu: f.tinjauDulu,
      deteksi: f.deteksi,
      maks: f.maks.trim() && Number.isInteger(maks) && maks > 0 ? maks : null,
      lokasi: f.pakaiLokasi ? f.lokasi : undefined,
      tandai: f.pakaiTandai ? f.tandai : undefined,
      pose: f.pakaiPose ? f.pose : undefined,
      jam: f.pakaiJam ? f.jam : undefined,
    });
    setMemuat(false);
    if (ok) onTutup();
  }

  return (
    <Laci
      terbuka={terbuka}
      onTutup={onTutup}
      judul={misi ? "Ubah misi" : "Misi baru"}
      keterangan={misi?.judul}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol memuat={memuat} onClick={simpan}>Simpan misi</Tombol>
        </>
      }
    >
      <Isian label="Nama misi" value={f.judul} onUbah={(v) => ubah("judul", v)} maks={100} galat={galat.judul} />
      <div className={k.duaKolom}>
        <Pilihan label="Jenis" pilihan={PILIHAN_JENIS} value={f.jenisFoto} onChange={(e) => ubah("jenisFoto", e.target.value)} />
        <Isian label="Poin" inputMode="numeric" value={f.poin} onUbah={(v) => ubah("poin", v)} galat={galat.poin} />
      </div>
      <Isian label="Penjelasan untuk peserta" multibaris value={f.penjelasan} onUbah={(v) => ubah("penjelasan", v)} maks={500} />

      <div className={l.aturan}>
        <p className={k.labelBagian}>Aturan foto</p>
        <p className={l.ket}>Foto langsung dari kamera aplikasi (tanpa galeri, lokasi aktif) selalu berlaku. Aturan di bawah tampil sebagai label di kartu misi dan daftar di lembar misi.</p>
      </div>

      <div className={l.grup}>
        <Centang label="Harus di lokasi tertentu" nyala={f.pakaiLokasi} onUbah={(v) => ubah("pakaiLokasi", v)} />
        {f.pakaiLokasi ? (
          <div className={l.anak}>
            <Isian label="Nama tempat" value={f.lokasi.nama} onUbah={(v) => ubah("lokasi", { ...f.lokasi, nama: v })} />
            <div className={k.duaKolom}>
              <Isian label="Garis lintang" inputMode="decimal" value={f.lokasi.lintang} onUbah={(v) => ubah("lokasi", { ...f.lokasi, lintang: v })} />
              <Isian label="Garis bujur" inputMode="decimal" value={f.lokasi.bujur} onUbah={(v) => ubah("lokasi", { ...f.lokasi, bujur: v })} />
            </div>
            <Isian label="Radius (m)" inputMode="numeric" value={f.lokasi.radius} onUbah={(v) => ubah("lokasi", { ...f.lokasi, radius: v })} bantuan="Kosong: 100 (bawaan)" />
          </div>
        ) : null}

        <Centang label="Menandai orang di foto" nyala={f.pakaiTandai} onUbah={(v) => ubah("pakaiTandai", v)} />
        {f.pakaiTandai ? (
          <div className={l.anak}>
            <div className={k.duaKolom}>
              <Isian label="Jumlah orang" inputMode="numeric" value={f.tandai.jumlah} onUbah={(v) => ubah("tandai", { ...f.tandai, jumlah: v })} />
              <Pilihan label="Siapa yang ditandai" pilihan={PILIHAN_SIAPA} value={f.tandai.siapa} onChange={(e) => ubah("tandai", { ...f.tandai, siapa: e.target.value })} />
            </div>
            <Centang label="Wajib" keterangan="Bila mati: boleh menandai sampai jumlah itu, tidak wajib." nyala={f.tandai.wajib} onUbah={(v) => ubah("tandai", { ...f.tandai, wajib: v })} />
          </div>
        ) : null}

        <Centang label="Pose atau benda yang harus tampak" nyala={f.pakaiPose} onUbah={(v) => ubah("pakaiPose", v)} />
        {f.pakaiPose ? (
          <div className={l.anak}>
            <Isian label="Label singkat" value={f.pose.label} onUbah={(v) => ubah("pose", { ...f.pose, label: v })} />
            <Isian label="Apa yang harus tampak (dibaca pemeriksa)" value={f.pose.isi} onUbah={(v) => ubah("pose", { ...f.pose, isi: v })} />
          </div>
        ) : null}

        <Centang label="Hanya berlaku pada jam tertentu" nyala={f.pakaiJam} onUbah={(v) => ubah("pakaiJam", v)} />
        {f.pakaiJam ? (
          <div className={l.anak}>
            <div className={k.duaKolom}>
              <Isian label="Mulai (WIB)" ikon="calendar-blank" value={f.jam.mulai} onUbah={(v) => ubah("jam", { ...f.jam, mulai: v })} />
              <Isian label="Sampai (WIB)" ikon="calendar-blank" value={f.jam.sampai} onUbah={(v) => ubah("jam", { ...f.jam, sampai: v })} />
            </div>
          </div>
        ) : null}
      </div>

      <Isian label={jenis === "kelompok" ? "Batas kirim per kelompok (kosong = tanpa batas)" : "Batas kirim per orang (kosong = tanpa batas)"} inputMode="numeric" value={f.maks} onUbah={(v) => ubah("maks", v)} />
      <Pilihan label="Deteksi otomatis dari foto Momen" pilihan={PILIHAN_DETEKSI} value={f.deteksi} onChange={(e) => ubah("deteksi", e.target.value as Deteksi)} />
      <div className={l.grupRapat}>
        <Centang label="Selalu tinjau dulu oleh panitia" keterangan="Walau pemeriksa otomatis menyatakan lolos." nyala={f.tinjauDulu} onUbah={(v) => ubah("tinjauDulu", v)} />
        <Centang label="Aktif (tampil di aplikasi peserta)" nyala={f.aktif} onUbah={(v) => ubah("aktif", v)} />
      </div>
    </Laci>
  );
}
