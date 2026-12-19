"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PESERTA, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui/Ikon";
import { TabSegmen, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { admin } from "../../rute";
import { HalamanKelola, KartuAdmin, KepalaKartu, Pilihan, simpanTiruan, useKeadaanDemo, useTos, type TabAdmin } from "../bersama/Kerangka";
import { BERANGKAT_SENDIRI_ADMIN, KARBON_ADMIN as K, type BerangkatSendiri } from "./data-lokal";
import { Centang, KartuAngka, LabelKecil, MedanTeks, Pemberitahuan, Radio, TombolTeks, gayaLokal as l } from "./Lokal";
import c from "./karbon.module.css";

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const REMAH = ["WAM", "Untuk peserta", "Jejak karbon"];
const JUMLAH_PESERTA = 60;

function tabKarbon(jumlah: number, perluDiisi = false): TabAdmin[] {
  return [
    { label: "Ringkasan", pola: "jejak-karbon" },
    { label: `Berangkat sendiri (${jumlah})`, pola: "jejak-karbon/berangkat-sendiri" },
    { label: perluDiisi ? "Pengaturan acara · Perlu diisi" : "Pengaturan acara", pola: "jejak-karbon/pengaturan-acara" },
  ];
}

/** Hook simpan bersama tiga layar Jejak karbon: memuat, tos, dan gagal sekali bila `?keadaan=gagal-simpan`. */
function useSimpanKarbon() {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [memuat, setMemuat] = useState(false);
  const gagalPertama = useRef(true);
  async function simpan(): Promise<boolean> {
    setMemuat(true);
    try {
      await simpanTiruan(keadaan === "gagal-simpan" && gagalPertama.current);
      tampilkanTos("Jejak karbon disimpan.");
      return true;
    } catch {
      gagalPertama.current = false;
      tampilkanTos("Belum tersimpan. Coba lagi.", true);
      return false;
    } finally {
      setMemuat(false);
    }
  }
  return { keadaan, tos, memuat, simpan };
}

/* ------------------------------- Ringkasan ------------------------------- */

/**
 * Admin · Jejak karbon · Ringkasan (59077). Keadaan: `memuat` (59499), `belum-diatur` (59549).
 * Tidak ada item Jejak karbon di menu samping desain, jadi entri ini tanpa `menu`.
 */
export function JejakKarbon(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const router = useRouter();
  const [lihat, setLihat] = useState(K.pesertaPratinjau.orang);
  const memuat = keadaan === "memuat";
  const belum = keadaan === "belum-diatur";

  if (memuat) {
    return (
      <HalamanKelola remah={REMAH} judul="Jejak karbon" keterangan="Memuat" tab={tabKarbon(BERANGKAT_SENDIRI_ADMIN.length)}>
        <div className={c.memuat} role="status" aria-label="Memuat jejak karbon">
          <span className={gabung(c.blok, c.blokPenuh)} />
          <div className={c.tigaKolom}><span className={c.blok} /><span className={c.blok} /><span className={c.blok} /></div>
          <div className={c.duaKolomMemuat}><span className={gabung(c.blok, c.blokTinggi)} /><span className={gabung(c.blok, c.blokTinggi)} /></div>
        </div>
      </HalamanKelola>
    );
  }

  const pratinjauAda = !belum && lihat === K.pesertaPratinjau.orang;

  return (
    <HalamanKelola
      remah={REMAH}
      judul="Jejak karbon"
      keterangan={belum ? K.keteranganBelum : K.keterangan}
      aksi={<Tombol disabled>Simpan</Tombol>}
      tab={tabKarbon(BERANGKAT_SENDIRI_ADMIN.length, belum)}
    >
      {belum ? (
        <Pemberitahuan jenis="peringatan" aksi={<Tombol onClick={() => router.push(admin("jejak-karbon/pengaturan-acara"))}>Isi sekarang</Tombol>}>{K.belumDiatur}</Pemberitahuan>
      ) : (
        <KartuAdmin>
          <KepalaKartu judul="Siapa mengisi apa" />
          <ul className={c.pengisi}>
            {K.pengisi.map((p) => (
              <li key={p.judul} className={c.ubin}>
                <span className={teks.title}>{p.judul}</span>
                <span className={gabung(teks.bodyS, l.redup)}>{p.isi}</span>
              </li>
            ))}
          </ul>
        </KartuAdmin>
      )}

      <div className={c.tigaKolom}>
        {K.angka.map((a) => <KartuAngka key={a.label} label={a.label} nilai={belum ? "-" : a.nilai} keterangan={belum ? "kg CO₂e" : a.satuan} />)}
        <KartuAngka label="Berangkat sendiri" nilai={belum ? "0" : String(BERANGKAT_SENDIRI_ADMIN.length)} keterangan={`dari ${JUMLAH_PESERTA}`}>
          {belum ? null : <span className={c.tautanKecil}><TombolTeks onClick={() => router.push(admin("jejak-karbon/berangkat-sendiri"))}>Lihat daftarnya</TombolTeks></span>}
        </KartuAngka>
      </div>

      <div className={c.duaKolom}>
        <KartuAdmin>
          <KepalaKartu judul="Asalnya" />
          <ul className={c.asal}>
            {K.asal.map((a) => (
              <li key={a.id} className={c.barisAsal}>
                <div className={c.barisAsalAtas}>
                  <span className={c.titik} style={{ background: a.warna }} aria-hidden />
                  <span className={gabung(teks.title, c.asalJudul)}>{a.label}</span>
                  <span className={gabung(teks.bodyS, l.redup)}>{belum ? "-" : a.teks}</span>
                </div>
                {belum ? null : (
                  <span className={c.jalur} aria-hidden><span className={c.isiJalur} style={{ width: `${a.persen}%`, background: a.warna }} /></span>
                )}
                <span className={gabung(teks.bodyS, l.redup)}>{belum ? "Belum diisi" : a.catatan}</span>
              </li>
            ))}
          </ul>
        </KartuAdmin>
        <KartuAdmin className={c.kartuPeserta}>
          <KepalaKartu judul="Kartu peserta" />
          <Pilihan
            label="Lihat sebagai"
            pilihan={PESERTA.map((o) => ({ nilai: o.id, label: o.nama }))}
            value={lihat}
            onChange={(e) => setLihat(e.target.value)}
          />
          <div className={c.pratinjau} aria-label={`Pratinjau kartu ${cariOrang(lihat).nama}`}>
            <Cincin isi={pratinjauAda} />
            <div className={c.pratinjauTeks}>
              <LabelKecil>Perkiraan</LabelKecil>
              <span className={teks.numeralS}>{pratinjauAda ? K.pesertaPratinjau.kg : "-"}</span>
              <span className={gabung(teks.bodyS, l.redup)}>kg CO₂e</span>
            </div>
          </div>
          <p className={gabung(teks.bodyS, l.redup)}>Pratinjau kartu yang dilihat peserta.</p>
        </KartuAdmin>
      </div>
    </HalamanKelola>
  );
}

/** Cincin 96 dengan ikon daun di tengah. Tanpa data: hanya lintasan. */
function Cincin({ isi }: { isi: boolean }) {
  const r = 40;
  const keliling = 2 * Math.PI * r;
  let geser = 0;
  return (
    <span className={c.cincin} aria-hidden>
      <svg width={96} height={96} viewBox="0 0 96 96">
        <circle cx={48} cy={48} r={r} fill="none" stroke="var(--w-surface)" strokeWidth={12} />
        {isi
          ? K.cincinRani.map((s) => {
              const panjang = (s.persen / 100) * keliling;
              const el = (
                <circle
                  key={s.warna} cx={48} cy={48} r={r} fill="none" stroke={s.warna} strokeWidth={12}
                  strokeDasharray={`${panjang} ${keliling - panjang}`} strokeDashoffset={-geser} transform="rotate(-90 48 48)"
                />
              );
              geser += panjang;
              return el;
            })
          : null}
      </svg>
      <Ikon nama="leaf" ukuran={32} className={c.daun} />
    </span>
  );
}

/* ---------------------------- Berangkat sendiri ---------------------------- */

/**
 * Admin · Jejak karbon · Berangkat sendiri (59206). Ke rombongan membuka konfirmasi di baris;
 * Ya mengeluarkan orang itu dari daftar dan mengaktifkan Simpan. `?keadaan=kembalikan` membuka konfirmasi Dewi seperti desain.
 */
export function KarbonBerangkatSendiri(_: PropsLayar) {
  const { keadaan, tos, memuat, simpan } = useSimpanKarbon();
  const [daftar, setDaftar] = useState<BerangkatSendiri[]>(BERANGKAT_SENDIRI_ADMIN);
  const [konfirmasi, setKonfirmasi] = useState<string | null>(null);
  const [berubah, setBerubah] = useState(false);
  const yangDikonfirmasi = konfirmasi ?? (keadaan === "kembalikan" && !berubah ? "dewi" : null);

  function kembalikan(id: string) {
    setDaftar((d) => d.filter((x) => x.orang !== id));
    setKonfirmasi(null);
    setBerubah(true);
  }

  return (
    <HalamanKelola
      remah={REMAH}
      judul="Jejak karbon"
      keterangan={K.keterangan}
      aksi={<Tombol disabled={!berubah} memuat={memuat} onClick={async () => { if (await simpan()) setBerubah(false); }}>Simpan</Tombol>}
      tab={tabKarbon(daftar.length)}
    >
      <p className={teks.bodyM}>{K.berangkatTeks}</p>
      {daftar.length ? (
        <div className={c.tabelWadah}>
          <div className={c.tabel} role="table" aria-label="Peserta berangkat sendiri">
            <div className={c.kepalaTabel} role="row">
              {["Peserta", "Kamar", "Perjalanan", "Perkiraan", "Aksi"].map((h) => <span key={h} role="columnheader"><LabelKecil as="span">{h}</LabelKecil></span>)}
            </div>
            {daftar.map((x) => {
              const o = cariOrang(x.orang);
              return (
                <div key={x.orang} className={c.barisTabel} role="row">
                  <span role="cell" className={c.sel}><span className={teks.title}>{o.panggilan}</span><span className={gabung(teks.bodyS, l.redup)}>{o.departemen}</span></span>
                  <span role="cell" className={gabung(teks.bodyS, c.sel)}>{x.kamar}</span>
                  <span role="cell" className={c.sel}><span className={teks.bodyS}>{x.dari}</span><span className={gabung(teks.bodyS, l.redup)}>{x.cara}</span></span>
                  <span role="cell" className={gabung(teks.bodyS, c.sel)}>{x.kg}</span>
                  <span role="cell" className={c.selAksi}>
                    {yangDikonfirmasi === x.orang ? (
                      <span className={c.konfirmasi}>
                        <span className={teks.bodyS}>Kembalikan ke rombongan?</span>
                        <Tombol varian="secondary" kecil onClick={() => setKonfirmasi(null)}>Batal</Tombol>
                        <Tombol varian="danger" kecil onClick={() => kembalikan(x.orang)} aria-label={`Ya, kembalikan ${o.panggilan} ke rombongan`}>Ya</Tombol>
                      </span>
                    ) : (
                      <TombolTeks besar onClick={() => setKonfirmasi(x.orang)} aria-label={`Kembalikan ${o.panggilan} ke rombongan`}>Ke rombongan</TombolTeks>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <KartuAdmin><p className={gabung(teks.bodyM, l.redup)}>Semua peserta ikut rombongan.</p></KartuAdmin>
      )}
      {tos}
    </HalamanKelola>
  );
}

/* ---------------------------- Pengaturan acara ---------------------------- */

const ANGKA = /^\d+([.,]\d+)?$/;

/** Admin · Jejak karbon · Pengaturan acara (59318). Formulir lokal; Simpan memvalidasi isian wajib. */
export function KarbonPengaturan(_: PropsLayar) {
  const { tos, memuat, simpan } = useSimpanKarbon();
  const p = K.pengaturan;
  const [isian, setIsian] = useState({ dari: p.dari, ke: p.ke, kendaraan: p.kendaraan, jarak: p.jarak, orang: p.orangPerKendaraan, pulangPergi: p.pulangPergi, malam: p.malam, porsi: p.porsi });
  const [berangkat, setBerangkat] = useState<"buka" | "tutup">("buka");
  const [cek, setCek] = useState(false);
  const ubah = (x: Partial<typeof isian>) => setIsian((s) => ({ ...s, ...x }));

  const galat = {
    dari: !isian.dari.trim() ? "Isi titik berangkat." : undefined,
    ke: !isian.ke.trim() ? "Isi tujuan." : undefined,
    jarak: !ANGKA.test(isian.jarak.trim()) ? "Isi jarak dalam angka." : undefined,
    orang: !ANGKA.test(isian.orang.trim()) ? "Isi jumlah orang dalam angka." : undefined,
    malam: !ANGKA.test(isian.malam.trim()) ? "Isi jumlah malam dalam angka." : undefined,
    porsi: !ANGKA.test(isian.porsi.trim()) ? "Isi jumlah porsi dalam angka." : undefined,
  };
  const ada = Object.values(galat).some(Boolean);
  const g = (k: keyof typeof galat) => (cek ? galat[k] : undefined);

  async function tekanSimpan() {
    setCek(true);
    if (ada) return;
    await simpan();
  }

  return (
    <HalamanKelola
      remah={REMAH}
      judul="Jejak karbon"
      keterangan={K.keterangan}
      aksi={<Tombol memuat={memuat} onClick={tekanSimpan}>Simpan</Tombol>}
      tab={tabKarbon(BERANGKAT_SENDIRI_ADMIN.length)}
    >
      <div className={c.duaKolomRata}>
        <div className={c.kolom}>
          <KartuAdmin>
            <KepalaKartu judul="Perjalanan rombongan" />
            <MedanTeks label="Dari" value={isian.dari} onUbah={(v) => ubah({ dari: v })} galat={g("dari")} />
            <MedanTeks label="Ke" value={isian.ke} onUbah={(v) => ubah({ ke: v })} galat={g("ke")} />
            <fieldset className={c.fieldset}>
              <legend className={c.legend}>Kendaraan</legend>
              <div className={c.radioBaris}>
                {p.pilihanKendaraan.map((k) => (
                  <Radio key={k} nama="kendaraan" nilai={k} terpilih={isian.kendaraan === k} onPilih={(v) => ubah({ kendaraan: v })}>{k}</Radio>
                ))}
              </div>
            </fieldset>
            <div className={c.duaIsian}>
              <MedanTeks label="Jarak sekali jalan" satuan="km" inputMode="decimal" value={isian.jarak} onUbah={(v) => ubah({ jarak: v })} galat={g("jarak")} />
              <MedanTeks label="Orang per kendaraan" satuan="orang" inputMode="numeric" value={isian.orang} onUbah={(v) => ubah({ orang: v })} galat={g("orang")} />
            </div>
            <Centang nyala={isian.pulangPergi} onUbah={(v) => ubah({ pulangPergi: v })}>Pulang-pergi</Centang>
          </KartuAdmin>
          <KartuAdmin>
            <KepalaKartu judul="Menginap dan makan" />
            <div className={c.duaIsian}>
              <MedanTeks label="Jumlah malam" satuan="malam" inputMode="numeric" value={isian.malam} onUbah={(v) => ubah({ malam: v })} galat={g("malam")} />
              <MedanTeks label="Porsi makan per orang" satuan="porsi" inputMode="numeric" value={isian.porsi} onUbah={(v) => ubah({ porsi: v })} galat={g("porsi")} />
            </div>
            <p className={gabung(teks.bodyS, l.redup)}>{K.kamarOtomatis}</p>
          </KartuAdmin>
          <KartuAdmin>
            <KepalaKartu judul="Berangkat sendiri" />
            <TabSegmen label="Berangkat sendiri" pilihan={[{ nilai: "buka", label: "Dibuka" }, { nilai: "tutup", label: "Ditutup" }]} nilai={berangkat} onPilih={setBerangkat} />
            <p className={gabung(teks.bodyS, l.redup)}>{K.berangkatCatatan}</p>
          </KartuAdmin>
        </div>
        <KartuAdmin>
          <KepalaKartu judul="Faktor emisi" />
          <ul className={c.faktor}>
            {K.faktor.map((f) => (
              <li key={f.nama} className={c.barisFaktor}>
                <span className={c.faktorTeks}><span className={teks.bodyM}>{f.nama}</span><span className={gabung(teks.bodyS, l.redup)}>{f.satuan}</span></span>
                <span className={teks.bodyM}>{f.nilai}</span>
              </li>
            ))}
          </ul>
          <p className={gabung(teks.bodyS, l.redup)}>{K.sumberFaktor}</p>
        </KartuAdmin>
      </div>
      {tos}
    </HalamanKelola>
  );
}

