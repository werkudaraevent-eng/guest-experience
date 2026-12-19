"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import { PANITIA, cariOrang } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol, TombolTautan } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { admin } from "../../rute";
import { Dialog, IkonAksi, KartuAdmin, KepalaKartu, Pilihan, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { DETIK_LEVEL, HASIL_PERMAINAN_1, HURUF, LEVEL, URL_LAYAR, type Kuis, type Soal } from "./data-lokal";
import { HalamanModul, InputHitung, KosongAdmin, TombolTeks } from "./KomponenLokal";
import { KET_KUIS, REMAH_KUIS, penandaToken } from "./KuisDaftar";
import { LaciSoal, type SoalDraf } from "./LaciSoal";
import { tokoKuis, useToko } from "./toko";
import g from "./kuis-detail.module.css";

/*
 * Admin Kuis live · Detail satu kuis. Satu halaman panjang: Judul dan Soal (65822), Ubah soal (66298, laci),
 * Pengendali dan Layar besar (66851), Hasil permainan (66972), Hapus kuis (67120, dialog).
 * `?keadaan=` ubah-soal, pengendali, hasil, hapus membuka frame itu langsung.
 */

const urutkan = (soal: Soal[]) => LEVEL.flatMap((lv) => soal.filter((x) => x.level === lv));

function unduhCsv(nama: string, baris: (string | number)[][]) {
  const isi = baris.map((b) => b.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n");
  if (typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(new Blob([isi], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nama;
  a.click();
  URL.revokeObjectURL(url);
}

export function KuisDetail({ param }: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const router = useRouter();
  const daftar = useToko(tokoKuis);
  const kuis = daftar.find((k) => k.id === param.id) ?? null;
  const [tos, tampilTos] = useTos();

  const [judul, setJudul] = useState(kuis?.judul ?? "");
  const [simpanJudulMemuat, setSimpanJudulMemuat] = useState(false);
  const [laci, setLaci] = useState<{ soal: Soal | null } | null>(null);
  const [hapusSoal, setHapusSoal] = useState<Soal | null>(null);
  const [pilihOrang, setPilihOrang] = useState("");
  const [hasilTerbuka, setHasilTerbuka] = useState<number | null>(null);
  const [dialogHapus, setDialogHapus] = useState(false);
  const [menghapus, setMenghapus] = useState(false);

  // Judul ikut kuis saat kuis berganti (disesuaikan saat render).
  const [idLalu, setIdLalu] = useState(kuis?.id);
  if (kuis?.id !== idLalu) {
    setIdLalu(kuis?.id);
    if (kuis) setJudul(kuis.judul);
  }

  useEffect(() => {
    if (!keadaan || !kuis) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); efek ini juga menggulir ke bagian lewat requestAnimationFrame
    if (keadaan === "ubah-soal" && kuis.soal[0]) setLaci({ soal: urutkan(kuis.soal)[0] });
    if (keadaan === "hasil") setHasilTerbuka(1);
    if (keadaan === "hapus") setDialogHapus(true);
    const tuju = keadaan === "pengendali" || keadaan === "hapus" ? "bagian-pengendali" : keadaan === "hasil" ? "bagian-permainan" : null;
    if (tuju) requestAnimationFrame(() => document.getElementById(tuju)?.scrollIntoView?.({ block: "start" }));
  }, [keadaan, kuis?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const soalUrut = useMemo(() => (kuis ? urutkan(kuis.soal) : []), [kuis]);

  if (!kuis) {
    return (
      <HalamanModul remah={REMAH_KUIS} judul="Kuis live" keterangan={KET_KUIS} tab={TAB_MODUL_ACARA}>
        <KosongAdmin ikon="target" judul="Kuis tidak ditemukan" isi="Kuis ini sudah dihapus." aksi={<TombolTautan varian="secondary" href={admin("modul-acara/kuis-live")}>Kembali ke daftar</TombolTautan>} />
      </HalamanModul>
    );
  }

  const ubahKuis = (f: (k: Kuis) => Kuis) => tokoKuis.ubah((d) => d.map((k) => (k.id === kuis.id ? f(k) : k)));

  const simpanJudul = async () => {
    setSimpanJudulMemuat(true);
    await simpanTiruan(false, 500);
    ubahKuis((k) => ({ ...k, judul: judul.trim() }));
    setSimpanJudulMemuat(false);
    tampilTos("Judul tersimpan.");
  };

  const simpanSoal = (draf: SoalDraf) => {
    const lama = laci?.soal;
    ubahKuis((k) => {
      const daftarSoal = lama
        ? k.soal.map((x) => (x.id === lama.id ? (x.level === draf.level ? { ...x, ...draf } : null) : x)).filter((x): x is Soal => x !== null)
        : [...k.soal];
      if (!lama || lama.level !== draf.level) daftarSoal.push({ id: lama?.id ?? `s-${Date.now().toString(36)}`, ...draf });
      return { ...k, soal: urutkan(daftarSoal) };
    });
    setLaci(null);
    tampilTos(lama ? "Soal tersimpan." : "Soal ditambahkan.");
  };

  const geser = (soal: Soal, arah: -1 | 1) => ubahKuis((k) => {
    const urut = urutkan(k.soal);
    const i = urut.findIndex((x) => x.id === soal.id);
    const j = i + arah;
    if (j < 0 || j >= urut.length || urut[j].level !== soal.level) return k;
    [urut[i], urut[j]] = [urut[j], urut[i]];
    return { ...k, soal: urut };
  });

  const hapusSatuSoal = () => {
    if (!hapusSoal) return;
    ubahKuis((k) => ({ ...k, soal: k.soal.filter((x) => x.id !== hapusSoal.id) }));
    setHapusSoal(null);
    tampilTos("Soal dihapus.");
  };

  const calon = PANITIA.filter((o) => !kuis.pengendali.some((p) => p.idOrang === o.id));
  const tambahPengendali = () => {
    if (!pilihOrang) return;
    ubahKuis((k) => ({ ...k, pengendali: [...k.pengendali, { idOrang: pilihOrang }] }));
    tampilTos(`${cariOrang(pilihOrang).panggilan} jadi pengendali.`);
    setPilihOrang("");
  };

  const urlLayar = kuis.token ? `${URL_LAYAR}${kuis.token}` : "";
  const gantiTautan = () => {
    const token = `qz_${Math.random().toString(36).slice(2, 10)}`;
    ubahKuis((k) => ({ ...k, token }));
    tampilTos(kuis.token ? "Tautan baru dibuat. Tautan lama sudah mati." : "Tautan layar besar dibuat.");
  };
  const salin = async () => {
    try { await navigator.clipboard?.writeText(urlLayar); tampilTos("Tautan disalin."); } catch { tampilTos("Tautan belum tersalin.", true); }
  };

  const mulaiUlang = () => {
    const nomor = Math.max(0, ...kuis.permainan.map((p) => p.nomor)) + 1;
    ubahKuis((k) => ({ ...k, permainan: [{ nomor, status: "lobi", keterangan: "0 dari 60 anggota sudah masuk" }, ...k.permainan] }));
    tampilTos(`Permainan ${nomor} dibuka.`);
  };

  const hapusKuis = async () => {
    setMenghapus(true);
    await simpanTiruan(false, 500);
    tokoKuis.ubah((d) => d.filter((k) => k.id !== kuis.id));
    router.push(admin("modul-acara/kuis-live"));
  };

  const unduhHasil = () => {
    const h = HASIL_PERMAINAN_1;
    unduhCsv("hasil-permainan-1.csv", [
      ["Peringkat", "Kelompok", "Anggota", "Skor tim"], ...h.kelompok.map((b) => [b.peringkat, b.kelompok, b.anggota, b.skor]), [],
      ["No", "Anggota", "Benar", "Sumbangan"], ...h.sumbangan.map((b) => [b.no, b.anggota, b.benar, b.sumbangan]), [],
      ["Soal", "Benar", "Salah", "Tidak menjawab"], ...h.perSoal.map((b) => [b.soal, b.benar, b.salah, b.tidak]),
    ]);
    tampilTos("Hasil permainan 1 diunduh.");
  };

  const nomorSoal = laci?.soal ? soalUrut.findIndex((x) => x.id === laci.soal!.id) + 1 : soalUrut.length + 1;

  return (
    <HalamanModul
      remah={[...REMAH_KUIS, kuis.judul]}
      judul={kuis.judul}
      keterangan={KET_KUIS}
      tab={TAB_MODUL_ACARA}
      aksi={<TombolTautan varian="secondary" href={admin("modul-acara/kuis-live")}>Kembali ke daftar</TombolTautan>}
    >
      {/* Judul */}
      <KartuAdmin aria-labelledby="bagian-judul">
        <h2 id="bagian-judul" className={teks.heading2}>Judul</h2>
        <div className={g.judulBaris}>
          <InputHitung label="Judul (tampil di layar besar dan sesi Kuis di Agenda)" nilai={judul} onUbah={setJudul} maks={80} />
          <Tombol className={g.judulTombol} onClick={simpanJudul} memuat={simpanJudulMemuat} disabled={!judul.trim() || judul.trim() === kuis.judul}>Simpan judul</Tombol>
        </div>
      </KartuAdmin>

      {/* Soal */}
      <KartuAdmin aria-labelledby="bagian-soal">
        <h2 id="bagian-soal" className={teks.heading2}>Soal · {kuis.soal.length}</h2>
        {LEVEL.map((lv) => {
          const grup = soalUrut.filter((x) => x.level === lv);
          if (grup.length === 0) return null;
          const sebelum = LEVEL.slice(0, LEVEL.indexOf(lv)).reduce((n, l) => n + soalUrut.filter((x) => x.level === l).length, 0);
          return (
            <section key={lv} className={g.level} aria-label={`Soal ${lv}`}>
              <div className={g.levelKepala}>
                <h3 className={teks.heading2}>{lv}</h3>
                <p className={g.levelInfo}>{DETIK_LEVEL[lv]} detik per soal · {grup.length} soal</p>
              </div>
              <ol className={g.soalDaftar}>
                {grup.map((x, i) => {
                  const nomor = sebelum + i + 1;
                  return (
                    <li key={x.id} className={g.soalBaris}>
                      <span className={g.soalNo}>{nomor}</span>
                      <div className={g.soalIsi}>
                        <p className={teks.title}>{x.teks}</p>
                        <ul className={g.opsiGrid}>
                          {x.pilihan.map((p, j) => (
                            <li key={j} className={x.benar === j ? g.opsiBenar : g.opsi}>
                              {x.benar === j
                                ? <><Ikon nama="check-circle" ukuran={16} /><span className={g.tersembunyi}>Jawaban benar, pilihan {HURUF[j]}:</span></>
                                : <span className={g.opsiHuruf}>{HURUF[j]}</span>}
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className={gayaAdmin.aksiSel}>
                        <IkonAksi ikon="pencil-simple" label={`Ubah soal ${nomor}`} onClick={() => setLaci({ soal: x })} />
                        <IkonAksi ikon="caret-up" label={`Naikkan soal ${nomor}`} disabled={i === 0} onClick={() => geser(x, -1)} />
                        <IkonAksi ikon="caret-down" label={`Turunkan soal ${nomor}`} disabled={i === grup.length - 1} onClick={() => geser(x, 1)} />
                        <IkonAksi ikon="trash" label={`Hapus soal ${nomor}`} onClick={() => setHapusSoal(x)} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
        <div><Tombol varian="secondary" onClick={() => setLaci({ soal: null })}>Tambah soal</Tombol></div>
      </KartuAdmin>

      {/* Pengendali */}
      <KartuAdmin aria-labelledby="bagian-pengendali-judul" id="bagian-pengendali" className={g.jangkar}>
        <KepalaKartu judul={<span id="bagian-pengendali-judul">Pengendali</span>} keterangan="Pengendali membuka Kendalikan kuis di Beranda dan menekan Lanjut. Pemegang akses WAM selalu bisa." />
        {kuis.pengendali.length > 0 ? (
          <ul className={g.kotakBaris}>
            {kuis.pengendali.map((p) => {
              const o = cariOrang(p.idOrang);
              return (
                <li key={p.idOrang} className={gayaAdmin.barisKartu}>
                  <div className={gayaAdmin.barisKartuTeks}>
                    <span className={teks.title}>{o.panggilan}</span>
                    <span className={g.redup}>{o.departemen}</span>
                  </div>
                  <TombolTeks aria-label={`Hapus ${o.panggilan} dari pengendali`} onClick={() => { ubahKuis((k) => ({ ...k, pengendali: k.pengendali.filter((x) => x.idOrang !== p.idOrang) })); tampilTos(`${o.panggilan} bukan pengendali lagi.`); }}>Hapus</TombolTeks>
                </li>
              );
            })}
          </ul>
        ) : null}
        <div className={g.tambahBaris}>
          <Pilihan label="Tambah pengendali" value={pilihOrang} onChange={(e) => setPilihOrang(e.target.value)} pilihan={[{ nilai: "", label: "Pilih orang" }, ...calon.map((o) => ({ nilai: o.id, label: [o.panggilan, o.departemen].filter(Boolean).join(" · ") }))]} />
          <Tombol varian="secondary" className={g.tambahTombol} onClick={tambahPengendali} disabled={!pilihOrang}>Tambah</Tombol>
        </div>
      </KartuAdmin>

      {/* Layar besar */}
      <KartuAdmin aria-labelledby="bagian-layar">
        <KepalaKartu judul={<span id="bagian-layar">Layar besar</span>} keterangan="Buka tautan ini di laptop proyektor. Satu tautan untuk satu kuis; tautan lama mati begitu tautan baru dibuat." />
        {kuis.token ? (
          <>
            <div><Chip nada="primary">Tautan aktif ••••{penandaToken(kuis.token)}</Chip></div>
            <p className={g.url}>{urlLayar}</p>
            <div className={g.tombolBaris}>
              <Tombol varian="secondary" onClick={salin}>Salin tautan</Tombol>
              <Tombol varian="secondary" onClick={() => tampilTos("Tautan contoh, tidak dibuka di data dummy.")}>Buka di tab baru</Tombol>
              <Tombol varian="secondary" onClick={gantiTautan}>Ganti tautan</Tombol>
            </div>
          </>
        ) : (
          <>
            <div><Chip nada="peringatan">Belum ada tautan layar besar</Chip></div>
            <div><Tombol varian="secondary" onClick={gantiTautan}>Buat tautan layar besar</Tombol></div>
          </>
        )}
      </KartuAdmin>

      {/* Permainan dan hasil */}
      <KartuAdmin aria-labelledby="bagian-permainan-judul" id="bagian-permainan" className={g.jangkar}>
        <KepalaKartu judul={<span id="bagian-permainan-judul">Permainan dan hasil</span>} keterangan="Skor per anggota: benar 300 sampai 500 poin (makin cepat makin besar), salah dan tidak menjawab 0. Skor tim adalah jumlah skor anggota." />
        {kuis.permainan.length > 0 ? (
          <ul className={g.kotakBaris}>
            {kuis.permainan.map((p) => (
              <li key={p.nomor} className={gayaAdmin.barisKartu}>
                <div className={gayaAdmin.barisKartuTeks}>
                  <span className={teks.title}>Permainan {p.nomor}</span>
                  <span className={g.redup}>{p.keterangan}</span>
                </div>
                {p.status === "lobi" ? <Chip nada="sukses">Lobi terbuka</Chip> : <Chip>Selesai</Chip>}
                <Tombol varian="secondary" aria-expanded={hasilTerbuka === p.nomor} aria-label={`Hasil permainan ${p.nomor}`} onClick={() => setHasilTerbuka((h) => (h === p.nomor ? null : p.nomor))}>Hasil</Tombol>
              </li>
            ))}
          </ul>
        ) : null}
        <div><Tombol onClick={mulaiUlang}>Mulai ulang (permainan baru)</Tombol></div>
      </KartuAdmin>

      {hasilTerbuka !== null ? (
        hasilTerbuka === 1 && kuis.id === "kuis-wam-2026" ? (
          <KartuAdmin aria-labelledby="judul-hasil">
            <h2 id="judul-hasil" className={teks.heading2}>{HASIL_PERMAINAN_1.judul}</h2>
            <div><Tombol varian="secondary" onClick={unduhHasil}>Unduh Excel</Tombol></div>
            <TabelPil kepala={["Peringkat", "Kelompok", "Anggota", "Skor tim"]} baris={HASIL_PERMAINAN_1.kelompok.map((b) => [b.peringkat, b.kelompok, b.anggota, b.skor])} label="Skor per kelompok" />
            <p className={gayaAdmin.labelBagian}>{HASIL_PERMAINAN_1.labelSumbangan}</p>
            <TabelPil kepala={["No", "Anggota", "Benar", "Sumbangan"]} baris={HASIL_PERMAINAN_1.sumbangan.map((b) => [b.no, b.anggota, b.benar, b.sumbangan])} label="Sumbangan per anggota Jodipan" />
            <p className={gayaAdmin.labelBagian}>Per soal</p>
            <TabelPil kepala={["Soal", "Benar", "Salah", "Tidak menjawab"]} baris={HASIL_PERMAINAN_1.perSoal.map((b) => [b.soal, b.benar, b.salah, b.tidak])} label="Jawaban per soal" lebar />
          </KartuAdmin>
        ) : (
          <KosongAdmin ikon="trophy" judul={`Hasil permainan ${hasilTerbuka}`} isi="Hasil tampil sesudah permainan selesai." />
        )
      ) : null}

      {/* Hapus kuis */}
      <KartuAdmin aria-labelledby="bagian-hapus">
        <KepalaKartu judul={<span id="bagian-hapus">Hapus kuis</span>} keterangan="Menghapus kuis beserta semua permainan dan hasilnya. Ini tidak bisa dibatalkan." />
        <div><Tombol varian="danger" onClick={() => setDialogHapus(true)}>Hapus kuis</Tombol></div>
      </KartuAdmin>

      <LaciSoal terbuka={laci !== null} onTutup={() => setLaci(null)} soal={laci?.soal ?? null} nomor={nomorSoal} onSimpan={simpanSoal} />

      <Dialog
        terbuka={dialogHapus}
        onTutup={() => setDialogHapus(false)}
        judul="Hapus kuis?"
        kaki={<><Tombol varian="secondary" onClick={() => setDialogHapus(false)}>Batal</Tombol><Tombol varian="danger" memuat={menghapus} onClick={hapusKuis}>Hapus kuis</Tombol></>}
      >
        {kuis.judul} beserta semua permainan dan hasilnya akan dihapus. Ini tidak bisa dibatalkan.
      </Dialog>

      <Dialog
        terbuka={hapusSoal !== null}
        onTutup={() => setHapusSoal(null)}
        judul="Hapus soal?"
        kaki={<><Tombol varian="secondary" onClick={() => setHapusSoal(null)}>Batal</Tombol><Tombol varian="danger" onClick={hapusSatuSoal}>Hapus soal</Tombol></>}
      >
        {hapusSoal?.teks}
      </Dialog>
      {tos}
    </HalamanModul>
  );
}

/** Tabel hasil: kepala huruf renggang, tiap baris kotak berbingkai (66972). */
function TabelPil({ kepala, baris, label, lebar }: { kepala: string[]; baris: (string | number)[][]; label: string; lebar?: boolean }) {
  return (
    <div className={g.pilWadah}>
      <table className={lebar ? `${g.pil} ${g.pilLebar}` : g.pil} aria-label={label}>
        <thead><tr>{kepala.map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead>
        <tbody>
          {baris.map((b, i) => (
            <tr key={i}>{b.map((x, j) => <Fragment key={j}><td>{x}</td></Fragment>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
