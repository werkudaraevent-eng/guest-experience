"use client";

import { useMemo, useState } from "react";
import { PESERTA } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Tombol, type IconName } from "../../../ui";
import { Dialog, HalamanKelola, IkonAksi, KartuAdmin, KepalaKartu, Pilihan, TAB_ISI_ACARA, gayaAdmin as k, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { Isian, LabelBagian, LaciLebar, gabung } from "./Bagian";
import {
  CONTOH_LANGKAH, HARI_LANGKAH, JENIS_LANGKAH, KURSI_AWAL, LANGKAH_AWAL, RUNDOWN_AWAL, TEKS_PERJALANAN, nama,
  type BarisKursi, type JenisLangkah, type LangkahAdmin,
} from "./data-lokal";
import s from "./isi-acara.module.css";

/*
 * Isi acara → Perjalanan (desain 34): Daftar 62466, Tambah langkah 62653, Kursi 62956.
 * Data Jejak karbon dihitung dari jarak dan jumlah kendaraan; tidak ada isian emisi. Semua di memori.
 */

const IKON_LANGKAH: Record<JenisLangkah, IconName> = { "Titik kumpul": "map-pin", Kereta: "train", "Bus atau shuttle": "bus" };

const waktu = (l: LangkahAdmin) => (l.jenis === "Titik kumpul" ? `${l.hari} · kumpul ${l.berangkat}` : `${l.hari} · ${l.berangkat}${l.tiba ? ` sampai ${l.tiba}` : ""}`);
const urut = (a: LangkahAdmin, b: LangkahAdmin) => a.urutan - b.urutan;

type IsiLangkah = Omit<LangkahAdmin, "id" | "kursi" | "urutan"> & { urutan: string };
const kosong = (arah: LangkahAdmin["arah"]): IsiLangkah => ({
  arah, jenis: "Kereta", judul: "", tempat: "", hari: arah === "Pulang" ? "Jum, 8 Jan" : "Sel, 5 Jan", berangkat: "", tiba: "", tiket: "", catatan: "", peta: "",
  koordinator: "", sesi: "", jarak: "", kendaraan: "", urutan: "",
});

function LaciLangkah({ terbuka, awal, ubahId, onTutup, onSimpan }: { terbuka: boolean; awal: IsiLangkah; ubahId: string | null; onTutup: () => void; onSimpan: (isi: IsiLangkah) => void }) {
  const [isi, setIsi] = useState<IsiLangkah>(awal);
  const [coba, setCoba] = useState(false);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, awal });
  if (lalu.terbuka !== terbuka || lalu.awal !== awal) {
    setLalu({ terbuka, awal });
    if (terbuka) { setIsi(awal); setCoba(false); }
  }
  const set = <K extends keyof IsiLangkah>(kunci: K, nilai: IsiLangkah[K]) => setIsi((x) => ({ ...x, [kunci]: nilai }));

  const galatJudul = !isi.judul.trim() ? "Tulis judul langkah" : undefined;
  const galatBerangkat = !/^\d{1,2}[.:]\d{2}$/.test(isi.berangkat.trim()) ? "Tulis jam seperti 10.00" : undefined;
  const galatPeta = isi.peta && !/^https:\/\//.test(isi.peta.trim()) ? "Tautan diawali https://" : undefined;
  const simpan = () => { setCoba(true); if (!galatJudul && !galatBerangkat && !galatPeta) onSimpan(isi); };

  const pilihanKoordinator = [{ nilai: "", label: "Tanpa koordinator" }, ...PESERTA.filter((o) => o.peranLain.includes("panitia") || ["laras", "eko", "sari"].includes(o.id)).map((o) => ({ nilai: o.id, label: o.panggilan }))];
  const pilihanSesi = [{ nilai: "", label: "Tanpa sesi" }, ...RUNDOWN_AWAL.filter((x) => x.jenis === "Perjalanan").map((x) => ({ nilai: x.id, label: `${x.judul} · ${x.mulai}` }))];

  return (
    <LaciLebar
      terbuka={terbuka}
      onTutup={onTutup}
      judul={ubahId ? "Ubah langkah" : "Tambah langkah"}
      keterangan={TEKS_PERJALANAN.tambahKeterangan}
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol onClick={simpan}>{ubahId ? "Simpan" : "Tambah langkah"}</Tombol></>}
    >
      <form className={s.formKolom} onSubmit={(e) => { e.preventDefault(); simpan(); }} noValidate>
        <LabelBagian>Langkah</LabelBagian>
        <div className={k.duaKolom}>
          <Pilihan label="Arah" pilihan={["Berangkat", "Pulang"]} value={isi.arah} onChange={(e) => set("arah", e.target.value as LangkahAdmin["arah"])} />
          <Pilihan label="Jenis" pilihan={JENIS_LANGKAH} value={isi.jenis} onChange={(e) => set("jenis", e.target.value as JenisLangkah)} />
        </div>
        <Isian label="Judul" nilai={isi.judul} onUbah={(v) => set("judul", v)} batas={100} placeholder="mis. Kereta" galat={coba ? galatJudul : undefined} />
        <Isian label="Tempat atau rute" nilai={isi.tempat} onUbah={(v) => set("tempat", v)} placeholder="mis. Stasiun Tugu · pintu selatan" />
        <Pilihan label="Hari" pilihan={HARI_LANGKAH} value={isi.hari} onChange={(e) => set("hari", e.target.value)} />
        <div className={k.duaKolom}>
          <Isian label="Berangkat" nilai={isi.berangkat} onUbah={(v) => set("berangkat", v)} placeholder="10.00" inputMode="decimal" galat={coba ? galatBerangkat : undefined} />
          <Isian label="Tiba (boleh kosong)" nilai={isi.tiba ?? ""} onUbah={(v) => set("tiba", v)} placeholder="17.00" inputMode="decimal" />
        </div>
        <LabelBagian>Untuk peserta</LabelBagian>
        <Isian label="Rincian tiket" nilai={isi.tiket ?? ""} onUbah={(v) => set("tiket", v)} placeholder="mis. KA (contoh) · Ekonomi" />
        <Isian label="Catatan" nilai={isi.catatan ?? ""} onUbah={(v) => set("catatan", v)} placeholder="mis. Tunjukkan KTP saat naik kereta." />
        <Isian label="Tautan peta" nilai={isi.peta ?? ""} onUbah={(v) => set("peta", v)} ikonAwal="map-pin" placeholder="https://maps.google.com/?q=" inputMode="url" galat={coba ? galatPeta : undefined} />
        <Pilihan label="Koordinator" bantuan={TEKS_PERJALANAN.bantuKoordinator} pilihan={pilihanKoordinator} value={isi.koordinator ?? ""} onChange={(e) => set("koordinator", e.target.value)} />
        <Pilihan label="Sesi rundown" bantuan={TEKS_PERJALANAN.bantuSesi} pilihan={pilihanSesi} value={isi.sesi ?? ""} onChange={(e) => set("sesi", e.target.value)} />
        <LabelBagian>Jejak karbon</LabelBagian>
        <div className={k.duaKolom}>
          <Isian label="Jarak" nilai={isi.jarak ?? ""} onUbah={(v) => set("jarak", v.replace(/[^0-9]/g, ""))} akhiran="km" inputMode="numeric" bantuan={TEKS_PERJALANAN.bantuJarak} />
          <Isian label="Jumlah kendaraan" nilai={isi.kendaraan ?? ""} onUbah={(v) => set("kendaraan", v.replace(/[^0-9]/g, ""))} inputMode="numeric" bantuan={TEKS_PERJALANAN.bantuKendaraan} />
        </div>
        <Isian label="Urutan" nilai={isi.urutan} onUbah={(v) => set("urutan", v.replace(/[^0-9]/g, ""))} inputMode="numeric" bantuan={TEKS_PERJALANAN.bantuUrutan} />
      </form>
    </LaciLebar>
  );
}

function LaciKursi({ langkah, terbuka, awal, onTutup, onSimpan }: { langkah: LangkahAdmin | null; terbuka: boolean; awal: BarisKursi[]; onTutup: () => void; onSimpan: (baris: BarisKursi[]) => void }) {
  const [baris, setBaris] = useState<BarisKursi[]>(awal);
  const [orangBaru, setOrangBaru] = useState("");
  const [tempelBuka, setTempelBuka] = useState(false);
  const [tempel, setTempel] = useState("");
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, awal });
  if (lalu.terbuka !== terbuka || lalu.awal !== awal) {
    setLalu({ terbuka, awal });
    if (terbuka) { setBaris(awal); setOrangBaru(""); setTempelBuka(false); setTempel(""); }
  }
  if (!langkah) return null;

  const sisa = PESERTA.filter((o) => !baris.some((b) => b.orang === o.id));
  const ubah = (id: string, bagian: Partial<BarisKursi>) => setBaris((d) => d.map((b) => (b.orang === id ? { ...b, ...bagian } : b)));

  function pakaiTempel() {
    // Kolom: Nama, Kursi, Kendaraan (dipisah tab). Nama dicocokkan dengan nama panggilan atau nama lengkap.
    const tambahan: BarisKursi[] = [];
    for (const b of tempel.split(/\r?\n/)) {
      const [n, kursi = "", kendaraan = ""] = b.split("\t").map((x) => x.trim());
      const o = PESERTA.find((p) => p.panggilan.toLowerCase() === n?.toLowerCase() || p.nama.toLowerCase() === n?.toLowerCase());
      if (o) tambahan.push({ orang: o.id, kursi, kendaraan });
    }
    setBaris((d) => [...d.filter((x) => !tambahan.some((t) => t.orang === x.orang)), ...tambahan]);
    setTempelBuka(false);
    setTempel("");
  }

  return (
    <LaciLebar
      terbuka={terbuka}
      onTutup={onTutup}
      lebar={640}
      judul={`Kursi · ${langkah.judul}`}
      keterangan={`${langkah.hari} · berangkat ${langkah.berangkat} · ${langkah.kursi ?? baris.length} orang`}
      kaki={
        <>
          <Tombol varian="secondary" onClick={() => setTempelBuka((x) => !x)} aria-expanded={tempelBuka}>Tempel dari Excel</Tombol>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol onClick={() => onSimpan(baris.filter((b) => b.kursi.trim() || b.kendaraan.trim()))}>Simpan kursi</Tombol>
        </>
      }
    >
      <div className={s.kursiTambah}>
        <Pilihan label="Tambah orang" pilihan={[{ nilai: "", label: "Pilih orang" }, ...sisa.map((o) => ({ nilai: o.id, label: o.panggilan }))]} value={orangBaru} onChange={(e) => setOrangBaru(e.target.value)} />
        <Tombol varian="secondary" disabled={!orangBaru} onClick={() => { setBaris((d) => [...d, { orang: orangBaru, kursi: "", kendaraan: "" }]); setOrangBaru(""); }}>Tambah</Tombol>
      </div>
      {tempelBuka ? (
        <div className={s.formKolom}>
          <Isian label="Tempel kursi" nilai={tempel} onUbah={setTempel} multibaris bantuan="Tiga kolom dari Excel: Nama, Kursi, Kendaraan." />
          <div><Tombol varian="secondary" onClick={pakaiTempel} disabled={!tempel.trim()}>Pakai tempelan</Tombol></div>
        </div>
      ) : null}
      <table className={s.kursiTabel}>
        <thead><tr><th scope="col">Nama</th><th scope="col">Kursi</th><th scope="col">Kendaraan</th><th scope="col"><span className={s.tersembunyi}>Hapus</span></th></tr></thead>
        <tbody>
          {baris.map((b) => (
            <tr key={b.orang}>
              <td className={s.kursiNama}>{nama(b.orang)}</td>
              <td><Isian label={`Kursi ${nama(b.orang)}`} labelTersembunyi nilai={b.kursi} onUbah={(v) => ubah(b.orang, { kursi: v })} placeholder="mis. Gerbong 3 · 12A" /></td>
              <td><Isian label={`Kendaraan ${nama(b.orang)}`} labelTersembunyi nilai={b.kendaraan} onUbah={(v) => ubah(b.orang, { kendaraan: v })} placeholder="mis. Kereta 1" /></td>
              <td><IkonAksi ikon="x" label={`Hapus ${nama(b.orang)} dari daftar kursi`} onClick={() => setBaris((d) => d.filter((x) => x.orang !== b.orang))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={gabung(teks.bodyS, k.redup)}>{TEKS_PERJALANAN.kursiCatatan}</p>
    </LaciLebar>
  );
}

type Laci = { jenis: "langkah"; awal: IsiLangkah; ubahId: string | null } | { jenis: "kursi"; id: string } | null;

export function Perjalanan() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [langkah, setLangkah] = useState<LangkahAdmin[]>(LANGKAH_AWAL);
  const [kursi, setKursi] = useState<Record<string, BarisKursi[]>>(KURSI_AWAL);
  const [laci, setLaci] = useState<Laci>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "tambah") setLaci({ jenis: "langkah", awal: { ...CONTOH_LANGKAH, urutan: String(CONTOH_LANGKAH.urutan) }, ubahId: null });
    if (keadaan === "kursi") setLaci({ jenis: "kursi", id: "l2" });
  }

  const tanpaKm = langkah.filter((l) => l.jenis !== "Titik kumpul" && !l.jarak).length;
  const karbon = useMemo(() => langkah.filter((l) => l.jarak).map((l) => `${l.judul} (${l.arah.toLowerCase()}): ${l.jarak} km · ${l.kendaraan || "1"} kendaraan`), [langkah]);

  function simpanLangkah(isi: IsiLangkah, ubahId: string | null) {
    const sejenis = langkah.filter((l) => l.arah === isi.arah);
    const baru: LangkahAdmin = {
      ...isi, id: ubahId ?? `l-${Date.now()}`, urutan: Number(isi.urutan) || sejenis.length + 1,
      tiba: isi.tiba || undefined, tiket: isi.tiket || undefined, catatan: isi.catatan || undefined, peta: isi.peta || undefined,
      koordinator: isi.koordinator || undefined, sesi: isi.sesi || undefined, jarak: isi.jarak || undefined, kendaraan: isi.kendaraan || undefined,
      kursi: langkah.find((l) => l.id === ubahId)?.kursi,
    };
    setLangkah((d) => (ubahId ? d.map((l) => (l.id === ubahId ? baru : l)) : [...d, baru]));
    setLaci(null);
    tampilkanTos(ubahId ? "Langkah tersimpan." : `${baru.judul} ditambahkan ke ${baru.arah}.`);
  }

  const lagiKursi = laci?.jenis === "kursi" ? langkah.find((l) => l.id === laci.id) ?? null : null;

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Isi acara", "Perjalanan"]}
      judul="Perjalanan"
      keterangan={TEKS_PERJALANAN.keterangan}
      tab={TAB_ISI_ACARA}
    >
      <KartuAdmin>
        <KepalaKartu
          judul={TEKS_PERJALANAN.karbonJudul}
          aksi={tanpaKm > 0 ? <Chip nada="peringatan" ikon="warning">{`${tanpaKm} langkah tanpa km`}</Chip> : <Chip nada="sukses">Lengkap</Chip>}
        />
        <p className={gabung(teks.bodyS, k.redup)}>{TEKS_PERJALANAN.karbonTeks}</p>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }} className={s.catatanRiwayat}>
          {karbon.map((x) => <li key={x} className={teks.bodyS}>{x}</li>)}
        </ul>
      </KartuAdmin>

      {(["Berangkat", "Pulang"] as const).map((arah) => {
        const daftar = langkah.filter((l) => l.arah === arah).sort(urut);
        return (
          <section key={arah} className={s.formKolom} aria-labelledby={`arah-${arah}`}>
            <div className={s.arahKepala}>
              <h2 id={`arah-${arah}`} className={teks.heading2}>{arah}</h2>
              <Tombol varian="secondary" onClick={() => setLaci({ jenis: "langkah", awal: kosong(arah), ubahId: null })}>Tambah langkah</Tombol>
            </div>
            {daftar.length === 0 ? (
              <div className={k.kartu}><p className={gabung(teks.bodyM, k.redup)}>{`Belum ada langkah ${arah.toLowerCase()}. Tambah langkah pertama, misalnya titik kumpul.`}</p></div>
            ) : (
              <KartuAdmin tanpaPad>
                {daftar.map((l) => (
                  <div key={l.id} className={s.langkah}>
                    <span className={s.langkahIkon} aria-hidden><Ikon nama={IKON_LANGKAH[l.jenis]} ukuran={20} /></span>
                    <div className={s.langkahIsi}>
                      <span className={teks.title}>{l.judul}{l.tempat ? ` · ${l.tempat}` : ""}</span>
                      <span className={gabung(teks.bodyS, k.redup)}>{waktu(l)}</span>
                      {l.tiket || l.koordinator ? <span className={gabung(teks.bodyS, k.redup)}>{l.tiket ?? `Koordinator ${nama(l.koordinator as string)}`}</span> : null}
                      <div className={s.penanda}>
                        {l.jenis === "Titik kumpul" ? <Chip nada="primary">Titik kumpul</Chip> : <Chip>{l.jenis}</Chip>}
                        {l.sesi ? <Chip>Di rundown</Chip> : null}
                        {l.kursi ? <Chip>{`${l.kursi} kursi`}</Chip> : null}
                        {l.jenis === "Bus atau shuttle" && l.kendaraan ? <Chip>{`${l.kendaraan} kendaraan`}</Chip> : null}
                        {l.jenis !== "Titik kumpul" ? (
                          l.jarak ? <Chip>{l.jenis === "Kereta" ? `${l.jarak} km · ${l.kendaraan || "1"} kendaraan` : `${l.jarak} km`}</Chip> : <Chip nada="peringatan">Jarak belum diisi</Chip>
                        ) : null}
                      </div>
                    </div>
                    <div className={s.aksiSesi}>
                      {l.jenis !== "Titik kumpul" ? <IkonAksi ikon="users-three" label={`Kursi ${l.judul}`} onClick={() => setLaci({ jenis: "kursi", id: l.id })} /> : null}
                      <IkonAksi ikon="pencil-simple" label={`Ubah ${l.judul}`} onClick={() => setLaci({ jenis: "langkah", awal: { ...l, tiba: l.tiba ?? "", urutan: String(l.urutan) }, ubahId: l.id })} />
                      <IkonAksi ikon="trash" label={`Hapus ${l.judul}`} onClick={() => setHapusId(l.id)} />
                    </div>
                  </div>
                ))}
              </KartuAdmin>
            )}
          </section>
        );
      })}

      <LaciLangkah
        terbuka={laci?.jenis === "langkah"}
        awal={laci?.jenis === "langkah" ? laci.awal : kosong("Berangkat")}
        ubahId={laci?.jenis === "langkah" ? laci.ubahId : null}
        onTutup={() => setLaci(null)}
        onSimpan={(isi) => simpanLangkah(isi, laci?.jenis === "langkah" ? laci.ubahId : null)}
      />
      <LaciKursi
        langkah={lagiKursi}
        terbuka={laci?.jenis === "kursi"}
        awal={laci?.jenis === "kursi" ? kursi[laci.id] ?? [] : []}
        onTutup={() => setLaci(null)}
        onSimpan={(baris) => {
          if (laci?.jenis === "kursi") setKursi((d) => ({ ...d, [laci.id]: baris }));
          setLaci(null);
          tampilkanTos(`Kursi tersimpan untuk ${baris.length} orang.`);
        }}
      />
      <Dialog
        terbuka={hapusId !== null}
        onTutup={() => setHapusId(null)}
        judul="Hapus langkah?"
        kaki={<><Tombol varian="secondary" onClick={() => setHapusId(null)}>Batal</Tombol><Tombol varian="danger" onClick={() => { setLangkah((d) => d.filter((l) => l.id !== hapusId)); setHapusId(null); tampilkanTos("Langkah dihapus."); }}>Hapus langkah</Tombol></>}
      >
        <p>{`${langkah.find((l) => l.id === hapusId)?.judul ?? "Langkah ini"} hilang dari Perjalanan peserta, bersama data kursinya.`}</p>
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}
