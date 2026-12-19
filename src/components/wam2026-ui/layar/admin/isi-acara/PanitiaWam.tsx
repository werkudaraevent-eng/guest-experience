"use client";

import { useId, useMemo, useState } from "react";
import { SEMUA_ORANG, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, TabSegmen, Tombol } from "../../../ui";
import { HalamanKelola, KartuAdmin, KepalaKartu, gayaAdmin as k, useKeadaanDemo, useTos, type TabAdmin } from "../bersama/Kerangka";
import { BarisSaklar, Isian, KosongKartu, Pemberitahuan, gabung } from "./Bagian";
import { ADMIN_AKTIF, BATAS_SEKSI, INTERN_AWAL, PANITIA_AWAL, PILIHAN_SEKSI, RESET_MENUNGGU, TEKS_PANITIA, nama, type BarisPanitia, type PeranPanitia } from "./data-lokal";
import s from "./isi-acara.module.css";

/*
 * Panitia WAM (desain 34): Daftar 59668, Ubah seksi 59805, BOD ditolak 59951, Kosong 60071.
 * Varian intern (DRAF izin): 83872 dan Izin skor intern dinyalakan 84047.
 * Semua perubahan hanya di memori layar ini.
 */

export const TAB_PANITIA = (menunggu: number): TabAdmin[] => [
  { label: "Panitia", pola: "panitia-wam" },
  { label: menunggu > 0 ? `Permintaan reset (${menunggu})` : "Permintaan reset", pola: "panitia-wam/permintaan-reset" },
];

type Banner = { jenis: "sukses" | "galat"; teks: string } | null;

const labelSeksi = (b: BarisPanitia) => {
  const seksi = b.seksi.trim() || "Tanpa seksi";
  return b.peran === "intern" ? `Intern · ${b.seksi.trim() || "Tanpa seksi"}` : seksi;
};

/** Kunci filter: seksi untuk panitia, "Intern" untuk intern. */
const kunciFilter = (b: BarisPanitia) => (b.peran === "intern" ? "Intern" : b.seksi.trim() || "Tanpa seksi");

function LayarPanitia({ intern }: { intern: boolean }) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const idDaftar = useId();

  const [daftar, setDaftar] = useState<BarisPanitia[]>(() => (intern ? [...PANITIA_AWAL, ...INTERN_AWAL] : PANITIA_AWAL));
  const [namaKaryawan, setNamaKaryawan] = useState("");
  const [seksi, setSeksi] = useState("");
  const [peran, setPeran] = useState<PeranPanitia>("panitia");
  const [galatNama, setGalatNama] = useState<string | undefined>();
  const [banner, setBanner] = useState<Banner>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [ubahId, setUbahId] = useState<string | null>(null);
  const [nilaiUbah, setNilaiUbah] = useState("");
  const [izinSkor, setIzinSkor] = useState(false);
  const [acaraAda, setAcaraAda] = useState(true);

  // Keadaan demo dari ?keadaan= (frame keadaan desain).
  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "kosong") { setDaftar([]); setAcaraAda(false); }
    if (keadaan === "ubah-seksi") { setBanner({ jenis: "sukses", teks: TEKS_PANITIA.ditambahkan }); setUbahId("hana"); setNilaiUbah("Konsumsi"); }
    if (keadaan === "ditambahkan") setBanner({ jenis: "sukses", teks: TEKS_PANITIA.ditambahkan });
    if (keadaan === "bod-ditolak") { setNamaKaryawan("Pak Surya"); setSeksi("Acara"); setBanner({ jenis: "galat", teks: TEKS_PANITIA.bodDitolak }); }
    if (keadaan === "izin-nyala") { setIzinSkor(true); setBanner({ jenis: "sukses", teks: TEKS_PANITIA.izinDisimpan }); }
  }

  const hitung = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of daftar) m.set(kunciFilter(b), (m.get(kunciFilter(b)) ?? 0) + 1);
    return m;
  }, [daftar]);

  // Urutan chip mengikuti desain: seksi bawaan, lalu seksi lain, Tanpa seksi, Intern.
  const chipFilter = useMemo(() => {
    const kunci = [...hitung.keys()];
    const bawaan = ["Acara", "Kamar", "Konsumsi", "Dokumentasi", "Transportasi", "Perlengkapan"].filter((x) => hitung.has(x));
    const lain = kunci.filter((x) => !bawaan.includes(x) && x !== "Tanpa seksi" && x !== "Intern" && x !== "Koordinator");
    return [...bawaan, ...lain, ...(hitung.has("Tanpa seksi") ? ["Tanpa seksi"] : []), ...(hitung.has("Intern") ? ["Intern"] : [])];
  }, [hitung]);

  const tampil = filter ? daftar.filter((b) => kunciFilter(b) === filter) : daftar;
  const sarannya = SEMUA_ORANG.filter((o) => !daftar.some((b) => b.orang === o.id));

  function tambah() {
    const cari = namaKaryawan.trim().toLowerCase();
    if (!cari) return;
    const o = SEMUA_ORANG.find((x) => x.nama.toLowerCase() === cari || x.panggilan.toLowerCase() === cari);
    setGalatNama(undefined);
    if (o?.peranLain.includes("bod")) {
      setBanner({ jenis: "galat", teks: intern ? "BOD tidak bisa menjadi panitia atau intern." : TEKS_PANITIA.bodDitolak });
      return;
    }
    if (!o) { setGalatNama("Nama ini tidak ada di Data karyawan. Pilih dari saran."); return; }
    if (daftar.some((b) => b.orang === o.id)) { setGalatNama(`${o.panggilan} sudah ada di daftar.`); return; }
    const peranBaru: PeranPanitia = intern ? peran : "panitia";
    setDaftar((d) => [{ orang: o.id, peran: peranBaru, seksi: seksi.trim(), olehId: ADMIN_AKTIF }, ...d]);
    setNamaKaryawan("");
    setSeksi("");
    setAcaraAda(true);
    setBanner({ jenis: "sukses", teks: peranBaru === "intern" ? "Ditambahkan sebagai intern." : TEKS_PANITIA.ditambahkan });
  }

  function hapus(b: BarisPanitia) {
    setDaftar((d) => d.filter((x) => x.orang !== b.orang));
    if (ubahId === b.orang) setUbahId(null);
    tampilkanTos(`${nama(b.orang)} dihapus dari ${b.peran === "intern" ? "intern" : "Panitia WAM"}.`);
  }

  function simpanSeksi(id: string) {
    setDaftar((d) => d.map((x) => (x.orang === id ? { ...x, seksi: nilaiUbah.trim() } : x)));
    setUbahId(null);
    tampilkanTos(`Seksi ${nama(id)} tersimpan.`);
  }

  function ubahIzin(v: boolean) {
    setIzinSkor(v);
    setBanner({ jenis: "sukses", teks: v ? TEKS_PANITIA.izinDisimpan : "Izin disimpan. Skor game kembali terkunci untuk intern sampai Award Night." });
  }

  const judulDaftar = intern ? `Panitia dan intern (${daftar.length})` : `Panitia WAM (${daftar.length})`;

  return (
    <HalamanKelola
      remah={["WAM", "Persiapan", "Panitia WAM"]}
      judul="Panitia WAM"
      keterangan={intern ? TEKS_PANITIA.keteranganIntern : TEKS_PANITIA.keterangan}
      tab={TAB_PANITIA(RESET_MENUNGGU.length)}
    >
      {!acaraAda ? <Pemberitahuan jenis="peringatan">{TEKS_PANITIA.acaraBelumAda}</Pemberitahuan> : null}
      {banner ? <Pemberitahuan jenis={banner.jenis} onTutup={banner.jenis === "galat" ? () => setBanner(null) : undefined}>{banner.teks}</Pemberitahuan> : null}

      <KartuAdmin aria-labelledby={`${idDaftar}-tambah`}>
        <div className={k.kartuKepalaTeks}>
          <h2 id={`${idDaftar}-tambah`} className={teks.heading2}>{intern ? TEKS_PANITIA.tambahJudulIntern : TEKS_PANITIA.tambahJudul}</h2>
          <p className={gabung(teks.bodyS, k.redup)}>{intern ? TEKS_PANITIA.tambahTeksIntern : TEKS_PANITIA.tambahTeks}</p>
        </div>
        <form
          className={gabung(s.formTambah, intern && s.formTambahIntern)}
          onSubmit={(e) => { e.preventDefault(); tambah(); }}
        >
          <Isian
            label="Karyawan"
            nilai={namaKaryawan}
            onUbah={(v) => { setNamaKaryawan(v); setGalatNama(undefined); }}
            placeholder="Ketik nama karyawan"
            list={`${idDaftar}-saran`}
            autoComplete="off"
            galat={galatNama}
          />
          <datalist id={`${idDaftar}-saran`}>
            {sarannya.map((o) => <option key={o.id} value={o.nama} />)}
          </datalist>
          {intern ? (
            <div className={k.medan}>
              <span className={s.peranLabel}>Peran</span>
              <TabSegmen label="Peran" nilai={peran} onPilih={setPeran} pilihan={[{ nilai: "panitia", label: "Panitia" }, { nilai: "intern", label: "Intern" }]} />
            </div>
          ) : null}
          <Isian label="Seksi (boleh kosong)" nilai={seksi} onUbah={setSeksi} placeholder="Mis. Acara" batas={BATAS_SEKSI} />
          <div className={s.formTombol}>
            <Tombol type="submit" disabled={!namaKaryawan.trim()}>Tambah</Tombol>
          </div>
        </form>
        <div className={s.chipBaris} role="group" aria-label="Isi seksi cepat">
          {PILIHAN_SEKSI.map((x) => <Chip key={x} terpilih={seksi === x} onClick={() => setSeksi(x)}>{x}</Chip>)}
        </div>
      </KartuAdmin>

      <KartuAdmin>
        {daftar.length === 0 ? (
          <KosongKartu ikon="users-three" judul={TEKS_PANITIA.kosongJudul} isi={TEKS_PANITIA.kosongTeks} />
        ) : (
          <>
            <KepalaKartu judul={judulDaftar} />
            <div className={s.chipBaris} role="group" aria-label="Saring menurut seksi">
              {chipFilter.map((x) => (
                <Chip key={x} terpilih={filter === x} onClick={() => setFilter((f) => (f === x ? null : x))}>{`${x} · ${hitung.get(x)}`}</Chip>
              ))}
            </div>
            <div className={s.daftarPanitia}>
              {tampil.map((b) =>
                ubahId === b.orang ? (
                  <form key={b.orang} className={s.ubahSeksi} onSubmit={(e) => { e.preventDefault(); simpanSeksi(b.orang); }}>
                    <div className={s.ubahSeksiBaris}>
                      <Isian label={`Seksi ${nama(b.orang)}`} nilai={nilaiUbah} onUbah={setNilaiUbah} placeholder="Mis. Acara" batas={BATAS_SEKSI} autoFocus />
                      <Tombol type="button" varian="secondary" onClick={() => setUbahId(null)}>Batal</Tombol>
                      <Tombol type="submit">Simpan</Tombol>
                    </div>
                  </form>
                ) : (
                  <div key={b.orang} className={s.barisPanitia}>
                    <div className={s.barisPanitiaTeks}>
                      <span className={teks.title}>{nama(b.orang)}</span>
                      <span className={gabung(teks.bodyS, k.redup)}>
                        {b.peran === "intern" ? "Intern" : cariOrang(b.orang).departemen ?? "Tanpa departemen"} · ditambahkan oleh {nama(b.olehId)}
                      </span>
                    </div>
                    <div className={s.barisPanitiaKanan}>
                      <Chip nada={b.peran === "intern" || !b.seksi.trim() ? "netral" : "primary"}>{labelSeksi(b)}</Chip>
                      {b.belumAkun ? <Chip nada="peringatan">Belum punya akun WAM</Chip> : null}
                      <button type="button" className={s.tombolTeks} onClick={() => { setUbahId(b.orang); setNilaiUbah(b.seksi); }} aria-label={`Ubah seksi ${nama(b.orang)}`}>
                        Seksi
                      </button>
                      <button type="button" className={gabung(s.tombolTeks, s.tombolTeksKecil, s.tombolBahaya)} onClick={() => hapus(b)} aria-label={`Hapus ${nama(b.orang)}`}>
                        Hapus
                      </button>
                    </div>
                  </div>
                ),
              )}
              {tampil.length === 0 ? <p className={gabung(teks.bodyM, k.redup, s.barisPanitia)}>Tidak ada orang di seksi ini.</p> : null}
            </div>
          </>
        )}
      </KartuAdmin>

      {intern ? (
        <KartuAdmin>
          <h2 className={teks.heading3}>{TEKS_PANITIA.izinJudul}</h2>
          <BarisSaklar judul={TEKS_PANITIA.izinLabel} keterangan={izinSkor ? TEKS_PANITIA.izinNyala : TEKS_PANITIA.izinMati} nyala={izinSkor} onUbah={ubahIzin} />
          <p className={gabung(teks.bodyS, k.redup)}>{TEKS_PANITIA.izinCatatan}</p>
        </KartuAdmin>
      ) : null}
      {tos}
    </HalamanKelola>
  );
}

/** Panitia WAM (59668 dan keadaannya). */
export function PanitiaWam() {
  return <LayarPanitia intern={false} />;
}

/** Panitia WAM dengan peran Intern dan izin skor (83872, 84047, DRAF izin). */
export function PanitiaIntern() {
  return <LayarPanitia intern />;
}
