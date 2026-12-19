"use client";

import { useMemo, useRef, useState } from "react";
import { PESERTA, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Switch, Tombol, TombolTautan } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { admin } from "../../rute";
import { HalamanKelola, KartuAdmin, KepalaKartu, Pilihan, gayaAdmin as k, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { MODUL, MODUL_DIUBAH, PENGATURAN, PILIHAN_KUESIONER, TEMA } from "./data-lokal";
import { MedanTeks, Pemberitahuan, Radio, TombolBahaya, gayaLokal as l } from "./Lokal";
import p from "./pengaturan.module.css";

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const HEKS = /^#[0-9A-Fa-f]{6}$/;
const BATAS_KV = 4 * 1024 * 1024;

/**
 * Admin · Pengaturan. Satu halaman berisi tiga bagian desain: Mode dan penguji (57747), Modul (57874, #modul)
 * dan Tema dan KV (58114, #tema). Desain tidak memberi tab, jadi bagian disusun berurutan dan dibuka lewat jangkar.
 * `?keadaan=modul-diubah` membuka 57990 (Survei, Jejak karbon, Misi dan poin dinyalakan, Simpan modul aktif).
 * `?keadaan=gagal-simpan` membuat simpan pertama gagal, lalu Coba lagi berhasil.
 */
export function Pengaturan(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const gagalPertama = useRef(true);

  async function simpan(pesan: string): Promise<boolean> {
    const gagal = keadaan === "gagal-simpan" && gagalPertama.current;
    try {
      await simpanTiruan(gagal);
      tampilkanTos(pesan);
      return true;
    } catch {
      gagalPertama.current = false;
      tampilkanTos("Belum tersimpan. Coba lagi.", true);
      return false;
    }
  }

  return (
    <HalamanKelola remah={["WAM", "Persiapan", "Pengaturan"]} judul="Pengaturan" keterangan={PENGATURAN.keterangan}>
      <Pemberitahuan jenis="info">{PENGATURAN.info}</Pemberitahuan>
      <div className={p.duaKolom}>
        <div className={p.kolom}>
          <ModeAcara simpan={simpan} />
          <ModeDemo tampilkanTos={tampilkanTos} />
        </div>
        <div className={p.kolom}>
          <Penguji tampilkanTos={tampilkanTos} />
          <KartuAdmin>
            <KepalaKartu judul="Siapa panitia?" keterangan={PENGATURAN.siapaPanitia} />
            <div><TombolTautan varian="secondary" href={admin("panitia-wam")}>Buka Panitia WAM</TombolTautan></div>
          </KartuAdmin>
        </div>
      </div>
      <ModulAcara simpan={simpan} diubah={keadaan === "modul-diubah"} />
      <TemaDanKv simpan={simpan} tampilkanTos={tampilkanTos} />
      {tos}
    </HalamanKelola>
  );
}

type Simpan = (pesan: string) => Promise<boolean>;

/* ---------- Mode acara ---------- */

function ModeAcara({ simpan }: { simpan: Simpan }) {
  const [aktif, setAktif] = useState("pra");
  const [pilih, setPilih] = useState("pra");
  const [memuat, setMemuat] = useState(false);
  async function pakai() {
    setMemuat(true);
    const ok = await simpan("Mode acara disimpan.");
    setMemuat(false);
    if (ok) setAktif(pilih);
  }
  return (
    <KartuAdmin>
      <KepalaKartu judul="Mode acara" />
      <fieldset className={p.daftarBingkai}>
        <legend className={p.tersembunyi}>Mode acara</legend>
        {PENGATURAN.mode.map((m) => (
          <div key={m.id} className={p.barisBingkai}>
            <Radio nama="mode-acara" nilai={m.id} terpilih={pilih === m.id} onPilih={setPilih} className={p.radioPenuh}>
              <span className={p.judulMode}>
                <span className={teks.title}>{m.judul}</span>
                {aktif === m.id ? <Chip nada="sukses">Dipakai sekarang</Chip> : null}
              </span>
              <span className={gabung(teks.bodyS, l.redup)}>{m.keterangan}</span>
            </Radio>
          </div>
        ))}
      </fieldset>
      <div><Tombol disabled={pilih === aktif} memuat={memuat} onClick={pakai}>Pakai mode ini</Tombol></div>
    </KartuAdmin>
  );
}

/* ---------- Mode demo ---------- */

function ModeDemo({ tampilkanTos }: { tampilkanTos: (p: string, g?: boolean) => void }) {
  const [nyala, setNyala] = useState(false);
  return (
    <KartuAdmin>
      <KepalaKartu judul="Mode demo" />
      <div className={gabung(k.barisSaklar, p.barisDemo)}>
        <div className={k.barisSaklarTeks}>
          <span className={teks.title}>{PENGATURAN.demo.judul}</span>
          <span className={gabung(teks.bodyS, l.redup)}>{PENGATURAN.demo.keterangan}</span>
        </div>
        <Switch nyala={nyala} label={PENGATURAN.demo.judul} onUbah={(n) => { setNyala(n); tampilkanTos(n ? "Mode demo menyala." : "Mode demo mati."); }} />
      </div>
      <p className={gabung(teks.bodyS, l.redup)}>{PENGATURAN.demo.catatan}</p>
    </KartuAdmin>
  );
}

/* ---------- Penguji ---------- */

function Penguji({ tampilkanTos }: { tampilkanTos: (p: string, g?: boolean) => void }) {
  const [daftar, setDaftar] = useState<string[]>(PENGATURAN.penguji.awal);
  const [nama, setNama] = useState("");
  const [galat, setGalat] = useState<string>();
  const saran = useMemo(() => PESERTA.filter((o) => !daftar.includes(o.id)), [daftar]);

  function tambah() {
    const cari = nama.trim().toLowerCase();
    if (!cari) { setGalat("Ketik nama karyawan dulu."); return; }
    const o = PESERTA.find((x) => x.nama.toLowerCase() === cari || x.panggilan.toLowerCase() === cari);
    if (!o) { setGalat("Nama ini tidak ada di daftar karyawan."); return; }
    if (daftar.includes(o.id)) { setGalat(`${o.panggilan} sudah menjadi penguji.`); return; }
    setDaftar((d) => [...d, o.id]);
    setNama("");
    setGalat(undefined);
    tampilkanTos(`${o.panggilan} ditambahkan sebagai penguji.`);
  }

  return (
    <KartuAdmin>
      <KepalaKartu judul="Penguji" keterangan={PENGATURAN.penguji.teks} />
      {daftar.length ? (
        <ul className={p.daftarBingkai}>
          {daftar.map((id) => {
            const o = cariOrang(id);
            return (
              <li key={id} className={gabung(p.barisBingkai, p.barisOrang)}>
                <span className={p.avatar} aria-hidden>{o.inisial}</span>
                <span className={p.teksOrang}>
                  <span className={teks.title}>{o.panggilan}</span>
                  <span className={gabung(teks.bodyS, l.redup)}>{o.departemen}</span>
                </span>
                <TombolBahaya aria-label={`Hapus ${o.panggilan} dari penguji`} onClick={() => { setDaftar((d) => d.filter((x) => x !== id)); tampilkanTos(`${o.panggilan} dihapus dari penguji.`); }}>Hapus</TombolBahaya>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className={p.barisTambah}>
        <div className={p.medanTambah}>
          <MedanTeks label="Tambah penguji" value={nama} onUbah={(v) => { setNama(v); setGalat(undefined); }} placeholder="Ketik nama karyawan" list="saran-penguji" galat={galat} autoComplete="off" onKeyDown={(e) => { if (e.key === "Enter") tambah(); }} />
          <datalist id="saran-penguji">{saran.map((o) => <option key={o.id} value={o.nama} />)}</datalist>
        </div>
        <Tombol varian="secondary" onClick={tambah} className={p.tombolTambah}>Tambah</Tombol>
      </div>
    </KartuAdmin>
  );
}

/* ---------- Modul ---------- */

function ModulAcara({ simpan, diubah }: { simpan: Simpan; diubah: boolean }) {
  const awal = useMemo(() => Object.fromEntries(MODUL.map((m) => [m.id, m.nyala])) as Record<string, boolean>, []);
  const [tersimpan, setTersimpan] = useState(awal);
  const [nyala, setNyala] = useState(awal);
  const [kuesioner, setKuesioner] = useState(PILIHAN_KUESIONER[0]);
  const [memuat, setMemuat] = useState(false);

  // ?keadaan=modul-diubah: nyalakan modul contoh saat penanda berubah (disesuaikan saat render).
  const [diubahLalu, setDiubahLalu] = useState(false);
  if (diubah !== diubahLalu) {
    setDiubahLalu(diubah);
    if (diubah) setNyala((n) => ({ ...n, ...Object.fromEntries(MODUL_DIUBAH.map((id) => [id, true])) }));
  }

  const berubah = MODUL.some((m) => nyala[m.id] !== tersimpan[m.id]);

  async function simpanModul() {
    setMemuat(true);
    const ok = await simpan("Modul disimpan.");
    setMemuat(false);
    if (ok) setTersimpan(nyala);
  }

  return (
    <KartuAdmin id="modul" className={p.jangkar}>
      <KepalaKartu judul="Modul" keterangan={PENGATURAN.modulTeks} />
      <ul className={p.daftarBingkai}>
        {MODUL.map((m) => (
          <li key={m.id} className={p.barisBingkai}>
            <div className={gabung(k.barisSaklar, p.barisModul)}>
              <div className={k.barisSaklarTeks}>
                <span className={teks.title}>{m.judul}</span>
                {m.keterangan.map((t) => <span key={t} className={gabung(teks.bodyS, l.redup)}>{t}</span>)}
              </div>
              <Switch nyala={nyala[m.id]} label={m.judul} onUbah={(n) => setNyala((s) => ({ ...s, [m.id]: n }))} />
            </div>
            {m.id === "survei" && nyala.survei ? (
              <div className={p.subIsian}>
                <Pilihan label="Kuesioner survei" pilihan={PILIHAN_KUESIONER} value={kuesioner} onChange={(e) => setKuesioner(e.target.value)} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <div><Tombol disabled={!berubah} memuat={memuat} onClick={simpanModul}>Simpan modul</Tombol></div>
    </KartuAdmin>
  );
}

/* ---------- Tema dan KV ---------- */

type Kv = { id: string; judul: string; src: string | null };

function TemaDanKv({ simpan, tampilkanTos }: { simpan: Simpan; tampilkanTos: (p: string, g?: boolean) => void }) {
  const [utama, setUtama] = useState(TEMA.warnaUtama);
  const [aksen, setAksen] = useState(TEMA.warnaAksen);
  const [huruf, setHuruf] = useState(TEMA.huruf[0]);
  const [memuat, setMemuat] = useState(false);
  const [kv, setKv] = useState<Kv[]>(TEMA.kv.map((x) => ({ id: x.id, judul: x.judul, src: x.ada ? TEMA.fotoKv : null })));
  const berkas = useRef<HTMLInputElement>(null);
  const [sasaran, setSasaran] = useState<string | null>(null);

  const galatUtama = HEKS.test(utama) ? undefined : "Tulis kode warna 6 digit, mis. #CC3206.";
  const galatAksen = HEKS.test(aksen) ? undefined : "Tulis kode warna 6 digit, mis. #7A1A22.";

  async function simpanTema() {
    setMemuat(true);
    await simpan("Tema disimpan.");
    setMemuat(false);
  }

  function pilihBerkas(id: string) {
    setSasaran(id);
    berkas.current?.click();
  }

  function berkasDipilih(f: File | undefined) {
    if (!f || !sasaran) return;
    if (f.size > BATAS_KV) { tampilkanTos("Berkas lebih dari 4 MB. Pilih yang lebih kecil.", true); return; }
    const src = typeof URL.createObjectURL === "function" ? URL.createObjectURL(f) : TEMA.fotoKv;
    setKv((d) => d.map((x) => (x.id === sasaran ? { ...x, src } : x)));
    tampilkanTos("Gambar diganti.");
    if (berkas.current) berkas.current.value = "";
  }

  return (
    <div id="tema" className={gabung(p.duaKolom, p.jangkar)}>
      <KartuAdmin>
        <KepalaKartu judul="Tema" keterangan={PENGATURAN.temaTeks} />
        <div className={p.duaWarna}>
          <MedanWarna label="Warna utama" nilai={utama} onUbah={setUtama} galat={galatUtama} />
          <MedanWarna label="Warna aksen acara" nilai={aksen} onUbah={setAksen} galat={galatAksen} />
        </div>
        <Pilihan label="Huruf judul" pilihan={TEMA.huruf} value={huruf} onChange={(e) => setHuruf(e.target.value)} />
        <div><Tombol disabled={!!galatUtama || !!galatAksen} memuat={memuat} onClick={simpanTema}>Simpan tema</Tombol></div>
      </KartuAdmin>
      <KartuAdmin>
        <KepalaKartu judul="Gambar KV" keterangan={PENGATURAN.kvTeks} />
        <ul className={p.daftarBingkai}>
          {kv.map((x) => (
            <li key={x.id} className={gabung(p.barisBingkai, p.barisKv)}>
              {x.src ? (
                <img src={x.src} alt="" width={64} height={40} className={p.gambarKv} />
              ) : (
                <span className={gabung(p.gambarKv, p.kvKosong)}>Kosong</span>
              )}
              <span className={gabung(teks.title, p.judulKv)}>{x.judul}</span>
              <span className={p.aksiKv}>
                {x.src ? (
                  <>
                    <Tombol varian="secondary" onClick={() => pilihBerkas(x.id)} aria-label={`Ganti ${x.judul}`}>Ganti</Tombol>
                    <TombolBahaya aria-label={`Hapus ${x.judul}`} onClick={() => { setKv((d) => d.map((y) => (y.id === x.id ? { ...y, src: null } : y))); tampilkanTos(`${x.judul} dihapus.`); }}>Hapus</TombolBahaya>
                  </>
                ) : (
                  <Tombol varian="secondary" onClick={() => pilihBerkas(x.id)} aria-label={`Unggah ${x.judul}`}>Unggah</Tombol>
                )}
              </span>
            </li>
          ))}
        </ul>
        <input ref={berkas} type="file" accept="image/webp,image/png,image/jpeg" className={p.tersembunyi} tabIndex={-1} aria-hidden onChange={(e) => berkasDipilih(e.target.files?.[0])} />
      </KartuAdmin>
    </div>
  );
}

/** Kotak warna (58158): contoh warna 32 di kiri yang membuka pemilih warna, kode heks di kanan. */
function MedanWarna({ label, nilai, onUbah, galat }: { label: string; nilai: string; onUbah: (v: string) => void; galat?: string }) {
  return (
    <MedanTeks
      label={label} value={nilai} onUbah={(v) => onUbah(v.toUpperCase())} maxLength={7} galat={galat} spellCheck={false}
      awal={
        <input
          type="color" className={p.contohWarna} value={HEKS.test(nilai) ? nilai : "#000000"}
          aria-label={`Pilih ${label.toLowerCase()}`} onChange={(e) => onUbah(e.target.value.toUpperCase())}
        />
      }
    />
  );
}
