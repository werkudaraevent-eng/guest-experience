"use client";

import { useEffect, useState, type DragEvent, type KeyboardEvent } from "react";
import { KELOMPOK, cariKelompok, cariOrang, type IdKelompok } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, Input, Switch, Tombol } from "../../../ui";
import { Dialog, IkonAksi, KartuAdmin, KepalaKartu, Laci, Pilihan, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BOBOT_BOD_AWAL, CALON_JURI, JURI_AWAL, PENAMPILAN_AWAL, type Penampilan } from "./data-lokal";
import { HalamanModul, KosongAdmin, KotakCari, OpsiCentang } from "./KomponenLokal";
import g from "./karaoke.module.css";

/*
 * Admin Karaoke Battle · Daftar (94140). Ubah penampilan (94367), Juri BOD (94718), Hapus penampilan (95076), Kosong (95313).
 * Semua perubahan di memori halaman.
 */

const namaKelompok = (id: IdKelompok) => `Kelompok ${cariKelompok(id).nama}`;
type Draf = { id: string | null; kelompok: IdKelompok | ""; lagu: string; urutan: string; jendela: string };

export function KaraokeDaftar() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilTos] = useTos();
  const [daftar, setDaftar] = useState<Penampilan[]>(PENAMPILAN_AWAL);
  const [juri, setJuri] = useState<string[]>(JURI_AWAL);
  const [bobot, setBobot] = useState(BOBOT_BOD_AWAL);
  const [klasemen, setKlasemen] = useState(true);
  const [draf, setDraf] = useState<Draf | null>(null);
  const [laciJuri, setLaciJuri] = useState(false);
  const [hapus, setHapus] = useState<Penampilan | null>(null);
  const [seret, setSeret] = useState<number | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [coba, setCoba] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); memanggil bukaUbah() yang memakai daftar awal
    if (keadaan === "kosong") setDaftar([]);
    const jodipan = PENAMPILAN_AWAL.find((p) => p.kelompok === "jodipan");
    if (keadaan === "ubah" && jodipan) bukaUbah(jodipan, PENAMPILAN_AWAL);
    if (keadaan === "juri") setLaciJuri(true);
    if (keadaan === "hapus" && jodipan) setHapus(jodipan);
  }, [keadaan]); // eslint-disable-line react-hooks/exhaustive-deps

  function bukaUbah(p: Penampilan, sumber = daftar) {
    setDraf({ id: p.id, kelompok: p.kelompok, lagu: p.lagu, urutan: String(sumber.findIndex((x) => x.id === p.id) + 1), jendela: p.jendela });
    setCoba(false);
  }
  const sisaKelompok = KELOMPOK.filter((k) => !daftar.some((p) => p.kelompok === k.id));
  const bukaBaru = () => {
    setDraf({ id: null, kelompok: sisaKelompok[0]?.id ?? "", lagu: "", urutan: String(daftar.length + 1), jendela: "90 detik" });
    setCoba(false);
  };

  const pindah = (dari: number, ke: number) => {
    if (ke < 0 || ke >= daftar.length || dari === ke) return;
    setDaftar((d) => {
      const x = [...d];
      const [item] = x.splice(dari, 1);
      x.splice(ke, 0, item);
      return x;
    });
  };

  const simpanPenampilan = async () => {
    if (!draf) return;
    setCoba(true);
    const n = Number(draf.urutan);
    const batas = draf.id ? daftar.length : daftar.length + 1;
    if (!draf.kelompok || !Number.isInteger(n) || n < 1 || n > batas || !draf.jendela.trim()) return;
    setMemuat(true);
    await simpanTiruan(false, 500);
    setMemuat(false);
    const kelompok = draf.kelompok;
    setDaftar((d) => {
      const lama = d.filter((p) => p.id !== draf.id);
      const item: Penampilan = { id: draf.id ?? `pn-${kelompok}`, kelompok, lagu: draf.lagu.trim(), jendela: draf.jendela.trim() };
      lama.splice(n - 1, 0, item);
      return lama;
    });
    tampilTos(draf.id ? "Penampilan tersimpan." : `${namaKelompok(kelompok)} masuk urutan ${n}.`);
    setDraf(null);
  };

  const hapusPenampilan = () => {
    if (!hapus) return;
    setDaftar((d) => d.filter((p) => p.id !== hapus.id));
    tampilTos(`${namaKelompok(hapus.kelompok)} keluar dari urutan.`);
    setHapus(null);
  };

  const perJuri = juri.length ? Math.round((bobot / juri.length) * 10) / 10 : 0;
  const angka = (x: number) => String(x).replace(".", ",");

  const tombolKeyboard = (e: KeyboardEvent, i: number) => {
    if (e.key === "ArrowUp") { e.preventDefault(); pindah(i, i - 1); }
    if (e.key === "ArrowDown") { e.preventDefault(); pindah(i, i + 1); }
  };

  return (
    <HalamanModul
      remah={["WAM", "Untuk peserta", "Modul acara", "Karaoke Battle"]}
      judul="Karaoke Battle"
      keterangan="Urutan tampil tiap kelompok, juri BOD, dan jendela vote penonton."
      tab={TAB_MODUL_ACARA}
      aksi={<Tombol onClick={bukaBaru} disabled={sisaKelompok.length === 0}>Penampilan baru</Tombol>}
    >
      <KartuAdmin aria-labelledby="judul-penilaian">
        <div>
          <h2 id="judul-penilaian" className={teks.title}>Penilaian</h2>
          <p className={g.redup}>Memakai sesi vote Karaoke Battle: BOD {bobot}%, penonton {100 - bobot}%. Atur di tab Vote.</p>
        </div>
        <div className={gayaAdmin.barisSaklar}>
          <div className={gayaAdmin.barisSaklarTeks}>
            <span className={teks.title}>Ikut klasemen</span>
            <span className={g.redup}>Nilai Karaoke Battle masuk ke klasemen WAM.</span>
          </div>
          <Switch nyala={klasemen} onUbah={(v) => { setKlasemen(v); tampilTos(v ? "Karaoke Battle ikut klasemen." : "Karaoke Battle tidak ikut klasemen."); }} label="Ikut klasemen" />
        </div>
      </KartuAdmin>

      <KartuAdmin aria-labelledby="judul-juri">
        <KepalaKartu
          judul={<span id="judul-juri">Juri BOD · {juri.length} orang</span>}
          keterangan={juri.length ? `Bobot ${bobot}% dibagi rata, ${angka(perJuri)}% per juri.` : "Belum ada juri. Pilih juri dari daftar BOD."}
          aksi={<Tombol varian="secondary" onClick={() => setLaciJuri(true)}>Atur juri</Tombol>}
        />
        {juri.length ? (
          <ul className={g.kotakBaris}>
            {juri.map((id) => {
              const o = cariOrang(id);
              return (
                <li key={id} className={gayaAdmin.barisKartu}>
                  <Avatar inisial={o.inisial} nama={o.panggilan} />
                  <div className={gayaAdmin.barisKartuTeks}>
                    <span className={teks.title}>{o.panggilan}</span>
                    <span className={g.redup}>BOD · {angka(perJuri)}%</span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </KartuAdmin>

      {daftar.length === 0 ? (
        <KosongAdmin ikon="users-three" judul="Belum ada penampilan" isi="Tambah enam penampilan, satu untuk tiap kelompok, lalu atur urutan tampilnya." />
      ) : (
        <KartuAdmin aria-labelledby="judul-urutan">
          <KepalaKartu judul={<span id="judul-urutan">Urutan tampil · {daftar.length} kelompok</span>} keterangan="Seret untuk mengubah urutan. Vote penonton dibuka sesudah tiap penampilan selesai." />
          <div className={gayaAdmin.tabelWadah}>
            <table className={gayaAdmin.tabel}>
              <thead>
                <tr><th scope="col"><span className={g.tersembunyi}>Geser</span></th><th scope="col">Urutan</th><th scope="col">Kelompok</th><th scope="col">Lagu</th><th scope="col">Jendela vote</th><th scope="col">Aksi</th></tr>
              </thead>
              <tbody>
                {daftar.map((p, i) => {
                  const nama = namaKelompok(p.kelompok);
                  return (
                    <tr
                      key={p.id}
                      draggable
                      onDragStart={(e: DragEvent) => { setSeret(i); e.dataTransfer.effectAllowed = "move"; }}
                      onDragOver={(e: DragEvent) => e.preventDefault()}
                      onDrop={(e: DragEvent) => { e.preventDefault(); if (seret !== null) pindah(seret, i); setSeret(null); }}
                      onDragEnd={() => setSeret(null)}
                      className={seret === i ? g.barisSeret : undefined}
                    >
                      <td className={g.selPegangan}>
                        <button type="button" className={g.pegangan} aria-label={`Geser ${nama}, urutan ${i + 1}. Tekan panah atas atau bawah untuk memindah.`} onKeyDown={(e) => tombolKeyboard(e, i)}>
                          <Ikon nama="dots-six-vertical" ukuran={20} />
                        </button>
                      </td>
                      <td>{i + 1}</td>
                      <td>{nama}</td>
                      <td>{p.lagu || "Belum diisi"}</td>
                      <td>{p.jendela}</td>
                      <td>
                        <div className={gayaAdmin.aksiSel}>
                          <IkonAksi ikon="pencil-simple" label={`Ubah penampilan ${nama}`} onClick={() => bukaUbah(p)} />
                          <IkonAksi ikon="trash" label={`Hapus penampilan ${nama}`} onClick={() => setHapus(p)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </KartuAdmin>
      )}

      <Laci
        terbuka={draf !== null}
        onTutup={() => setDraf(null)}
        judul={draf?.id ? "Ubah penampilan" : "Penampilan baru"}
        keterangan={draf?.id && draf.kelompok ? `Urutan ${draf.urutan} · ${namaKelompok(draf.kelompok)}` : "Satu penampilan untuk tiap kelompok"}
        kaki={<><Tombol varian="secondary" onClick={() => setDraf(null)}>Batal</Tombol><Tombol onClick={simpanPenampilan} memuat={memuat}>Simpan penampilan</Tombol></>}
      >
        {draf ? (
          <>
            {draf.id && draf.kelompok ? (
              <div className={g.bacaSaja}>
                <span className={g.labelKecil}>Kelompok</span>
                <span className={g.bacaSajaNilai}>{cariKelompok(draf.kelompok).nama}</span>
              </div>
            ) : (
              <Pilihan label="Kelompok" value={draf.kelompok} onChange={(e) => setDraf({ ...draf, kelompok: e.target.value as IdKelompok })} pilihan={sisaKelompok.map((k) => ({ nilai: k.id, label: k.nama }))} />
            )}
            <Input label="Judul lagu" placeholder="Belum diisi" value={draf.lagu} onChange={(e) => setDraf({ ...draf, lagu: e.target.value })} bantuan="Boleh kosong" />
            <Input
              label="Urutan tampil" inputMode="numeric" value={draf.urutan} onChange={(e) => setDraf({ ...draf, urutan: e.target.value })}
              galat={coba && !(Number(draf.urutan) >= 1 && Number(draf.urutan) <= (draf.id ? daftar.length : daftar.length + 1)) ? `Isi angka 1 sampai ${draf.id ? daftar.length : daftar.length + 1}.` : undefined}
            />
            <Input label="Jendela vote" value={draf.jendela} onChange={(e) => setDraf({ ...draf, jendela: e.target.value })} bantuan="Vote penonton dibuka sesudah penampilan selesai." galat={coba && !draf.jendela.trim() ? "Isi lama jendela vote." : undefined} />
          </>
        ) : null}
      </Laci>

      <LaciJuri terbuka={laciJuri} juri={juri} bobot={bobot} onTutup={() => setLaciJuri(false)} onSimpan={(j, b) => { setJuri(j); setBobot(b); setLaciJuri(false); tampilTos("Juri tersimpan."); }} />

      <Dialog
        terbuka={hapus !== null}
        onTutup={() => setHapus(null)}
        judul="Hapus penampilan?"
        kaki={<><Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol><Tombol varian="danger" onClick={hapusPenampilan}>Hapus penampilan</Tombol></>}
      >
        {hapus ? `Penampilan ${namaKelompok(hapus.kelompok)} keluar dari urutan. Kelompok sesudahnya naik satu urutan.` : null}
      </Dialog>
      {tos}
    </HalamanModul>
  );
}

function LaciJuri({ terbuka, juri, bobot, onTutup, onSimpan }: { terbuka: boolean; juri: string[]; bobot: number; onTutup: () => void; onSimpan: (juri: string[], bobot: number) => void }) {
  const [pilih, setPilih] = useState<string[]>(juri);
  const [bobotTeks, setBobotTeks] = useState(`${bobot}%`);
  const [cari, setCari] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [coba, setCoba] = useState(false);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, juri, bobot });
  if (lalu.terbuka !== terbuka || lalu.juri !== juri || lalu.bobot !== bobot) {
    setLalu({ terbuka, juri, bobot });
    if (terbuka) { setPilih(juri); setBobotTeks(`${bobot}%`); setCari(""); setCoba(false); }
  }

  const nilaiBobot = Number(bobotTeks.replace("%", "").trim());
  const bobotSah = Number.isFinite(nilaiBobot) && nilaiBobot >= 0 && nilaiBobot <= 100;
  const calon = CALON_JURI.map(cariOrang).filter((o) => o.panggilan.toLowerCase().includes(cari.trim().toLowerCase()));

  const simpan = async () => {
    setCoba(true);
    if (!bobotSah) return;
    setMemuat(true);
    await simpanTiruan(false, 500);
    setMemuat(false);
    onSimpan(CALON_JURI.filter((id) => pilih.includes(id)), nilaiBobot);
  };

  return (
    <Laci
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Juri BOD"
      keterangan="Pilih juri dari daftar BOD"
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol onClick={simpan} memuat={memuat}>Simpan juri</Tombol></>}
    >
      <KotakCari label="Cari nama BOD" nilai={cari} onUbah={setCari} />
      <fieldset className={g.daftarJuri}>
        <legend className={g.tersembunyi}>Juri BOD</legend>
        {calon.map((o) => (
          <OpsiCentang key={o.id} jenis="checkbox" label={o.panggilan} terpilih={pilih.includes(o.id)} onPilih={() => setPilih((p) => (p.includes(o.id) ? p.filter((x) => x !== o.id) : [...p, o.id]))} />
        ))}
        {calon.length === 0 ? <p className={g.redup}>Tidak ada nama BOD yang cocok.</p> : null}
      </fieldset>
      <Input label="Bobot juri" inputMode="numeric" value={bobotTeks} onChange={(e) => setBobotTeks(e.target.value)} bantuan={`Dibagi rata ke juri terpilih. Sisanya, ${bobotSah ? 100 - nilaiBobot : 100 - bobot}%, dari vote penonton.`} galat={coba && !bobotSah ? "Isi angka 0 sampai 100." : undefined} />
    </Laci>
  );
}
