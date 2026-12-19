"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { KELOMPOK, cariKelompok, cariOrang } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui/Ikon";
import { Avatar, Chip, KeadaanKosong, LencanaKelompok, Skeleton, Tombol, TombolTautan } from "../../../ui/dasar";
import { admin } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { Dialog, MemuatBaris, Pilihan, gayaAdmin as k, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BannerGalat, Centang } from "./Lokal";
import { kelompokDari, pindahkanOrang, tokoKelompok, ukuranWajar, useKelompok, type KeadaanKelompok } from "./toko";
import g from "./kelompok.module.css";

/*
 * [21189] Admin · Kelompok · Tabel dan panel. Keadaan dari ?keadaan=:
 * pindah-satu (21436, Rani dicentang, pilihan tujuan terbuka), seret (21720, Rani diseret ke Kayutangan),
 * pindah-massal (21977, 3 orang ke Cangar), galat (22348, nama kembar dan ukuran), memuat (22594),
 * berhasil (22702, tos simpan), kosong (22953). Semua perubahan hanya di memori.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const MAKS_TAMPIL = 6;

function subOrang(id: string): string {
  const o = cariOrang(id);
  if (!o) return "";
  const dep = o.departemen ?? "";
  return o.jabatan && o.jabatan !== "Staf" ? [dep, o.jabatan].filter(Boolean).join(" · ") : dep;
}
const namaOrang = (id: string) => cariOrang(id)?.nama ?? id;
const panggilan = (id: string) => cariOrang(id)?.panggilan ?? id;

/** Galat nama kembar per kelompok dari draf nama yang belum tersimpan. */
function cekKembar(s: KeadaanKelompok, draf: Partial<Record<IdKelompok, string>>): Partial<Record<IdKelompok, string>> {
  const hasil: Partial<Record<IdKelompok, string>> = {};
  for (const kel of KELOMPOK) {
    const nama = (draf[kel.id] ?? s.nama[kel.id]).trim();
    if (!nama) { hasil[kel.id] = "Isi nama kelompok"; continue; }
    const kembar = KELOMPOK.some((lain) => lain.id !== kel.id && (draf[lain.id] ?? s.nama[lain.id]).trim().toLowerCase() === nama.toLowerCase());
    if (kembar && draf[kel.id] !== undefined) hasil[kel.id] = "Nama sudah dipakai";
  }
  return hasil;
}

export function KelompokAdmin(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const s = useKelompok();
  const [tos, tampilkanTos] = useTos();
  const [draf, setDraf] = useState<Partial<Record<IdKelompok, string>>>({});
  const [centang, setCentang] = useState<string[]>([]);
  const [popover, setPopover] = useState(false);
  const [tujuanSatu, setTujuanSatu] = useState<IdKelompok | null>(null);
  const [massal, setMassal] = useState(false);
  const [tujuanMassal, setTujuanMassal] = useState<IdKelompok>("jodipan");
  const [koordinator, setKoordinator] = useState(false);
  const [calonKoord, setCalonKoord] = useState<string | null>(null);
  const [seret, setSeret] = useState<{ orang: string; ke: IdKelompok | null } | null>(null);
  const [memuat, setMemuat] = useState(false);
  const refInput = useRef<Partial<Record<IdKelompok, HTMLInputElement | null>>>({});
  const refBaris = useRef<Partial<Record<IdKelompok, HTMLDivElement | null>>>({});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); efek ini juga mengubah toko kelompok
    setDraf({}); setCentang([]); setPopover(false); setMassal(false); setSeret(null);
    if (keadaan === "pindah-satu") {
      tokoKelompok.atur((x) => ({ ...x, terpilih: "paralayang" }));
      setCentang(["rani"]); setTujuanSatu("kayutangan"); setPopover(true);
    } else if (keadaan === "seret") {
      tokoKelompok.atur((x) => ({ ...x, terpilih: "paralayang" }));
      setCentang(["rani"]); setSeret({ orang: "rani", ke: "kayutangan" });
    } else if (keadaan === "pindah-massal") {
      tokoKelompok.atur((x) => ({ ...x, terpilih: "paralayang" }));
      setCentang(["rani", "bagas", "dimas"]); setTujuanMassal("cangar"); setMassal(true);
    } else if (keadaan === "galat") {
      // 22348: Paralayang diberi nama Tugu (kembar); Cangar jadi 9 dan Coban Rondo 12. Desain menjumlah 61 orang,
      // di sini satu orang Kayutangan ikut pindah supaya total tetap 60 (Kayutangan 9).
      const st = tokoKelompok.ambil();
      if (st.anggota["coban-rondo"].length === 10) pindahkanOrang([...st.anggota.cangar.slice(-1), ...st.anggota.kayutangan.slice(-1)], "coban-rondo");
      tokoKelompok.atur((x) => ({ ...x, terpilih: "paralayang" }));
      setDraf({ paralayang: "Tugu" });
    } else if (keadaan === "berhasil") {
      tampilkanTos("Nama kelompok tersimpan.");
    }
  }, [keadaan, tampilkanTos]);

  const terpilih = s.terpilih;
  const kelTerpilih = cariKelompok(terpilih);
  const anggota = s.anggota[terpilih];
  const galatNama = cekKembar(s, draf);
  const ukuran = KELOMPOK.map((kel) => s.anggota[kel.id].length);
  const nKembar = Object.values(galatNama).filter((x) => x === "Nama sudah dipakai").length;
  const nUkuran = ukuran.filter((n) => !ukuranWajar(n)).length;
  const barisMasalah = KELOMPOK.findIndex((kel, i) => galatNama[kel.id] || !ukuranWajar(ukuran[i]));
  const totalOrang = ukuran.reduce((a, n) => a + n, 0);

  function pilihKelompok(id: IdKelompok) {
    if (id !== terpilih) setCentang([]);
    setPopover(false);
    tokoKelompok.atur((x) => ({ ...x, terpilih: id }));
  }

  async function simpanNama(id: IdKelompok) {
    const nilai = draf[id];
    if (nilai === undefined) return;
    if (nilai.trim() === s.nama[id]) { setDraf((d) => { const n = { ...d }; delete n[id]; return n; }); return; }
    if (galatNama[id]) return;
    await simpanTiruan(false, 300);
    tokoKelompok.atur((x) => ({ ...x, nama: { ...x.nama, [id]: nilai.trim() } }));
    setDraf((d) => { const n = { ...d }; delete n[id]; return n; });
    tampilkanTos("Nama kelompok tersimpan.");
  }

  function tombolNama(e: KeyboardEvent<HTMLInputElement>, id: IdKelompok) {
    if (e.key === "Enter") { e.preventDefault(); void simpanNama(id); }
    if (e.key === "Escape") setDraf((d) => { const n = { ...d }; delete n[id]; return n; });
  }

  async function pindah(ids: string[], ke: IdKelompok) {
    setMemuat(true);
    await simpanTiruan(false, 400);
    setMemuat(false);
    pindahkanOrang(ids, ke);
    setCentang([]); setPopover(false); setMassal(false); setSeret(null); setTujuanSatu(null);
    const nama = s.nama[ke];
    tampilkanTos(ids.length === 1 ? `Dipindahkan. ${panggilan(ids[0])} sekarang di ${nama}.` : `Dipindahkan. ${ids.length} orang sekarang di ${nama}.`);
  }

  function bukaPindah() {
    if (centang.length === 1) { setTujuanSatu(null); setPopover(true); }
    else if (centang.length > 1) { setTujuanMassal(KELOMPOK.find((x) => x.id !== terpilih)!.id); setMassal(true); }
  }

  async function simpanKoordinator() {
    if (!calonKoord) return;
    setMemuat(true);
    await simpanTiruan(false, 400);
    setMemuat(false);
    tokoKelompok.atur((x) => ({ ...x, koordinator: { ...x.koordinator, [terpilih]: calonKoord } }));
    setKoordinator(false);
    tampilkanTos(`${panggilan(calonKoord)} jadi koordinator ${s.nama[terpilih]}.`);
  }

  const kepala = (
    <div className={k.kepala}>
      <div className={k.kepalaTeks}>
        <h1 className={teks.heading1}>Kelompok</h1>
        <p className={gabung(teks.bodyS, k.redup)}>Ganti nama dan pindahkan peserta antar kelompok.</p>
      </div>
      {keadaan === "kosong" || keadaan === "memuat" ? null : (
        <div className={k.kepalaAksi}>
          <TombolTautan varian="secondary" href={admin("kelompok/impor")}>Impor kelompok</TombolTautan>
          <TombolTautan href={admin("kelompok/bagi")}>Bagi kelompok</TombolTautan>
        </div>
      )}
    </div>
  );

  if (keadaan === "memuat") {
    return (
      <div className={k.halaman} aria-busy="true">
        {kepala}
        <p className={g.memuatJudul}>Memuat kelompok</p>
        <div className={g.tata}>
          <div className={g.tabel}>{Array.from({ length: 6 }, (_, i) => <MemuatBaris key={i} label="Memuat kelompok" />)}</div>
          <div className={g.panel}>
            <Skeleton lebar={160} batang />
            {Array.from({ length: 6 }, (_, i) => <MemuatBaris key={i} label="Memuat anggota" />)}
          </div>
        </div>
      </div>
    );
  }

  if (keadaan === "kosong" || totalOrang === 0) {
    return (
      <div className={k.halaman}>
        {kepala}
        <div className={g.kosongWadah}>
          <KeadaanKosong ikon="users-three" judul="Belum ada kelompok" isi="Bagi otomatis dari data peserta, atau impor dari tabel." aksi={<TombolTautan href={admin("kelompok/bagi")}>Bagi kelompok</TombolTautan>} />
        </div>
      </div>
    );
  }

  const ukuranSama = ukuran.every((n) => n === ukuran[0]);
  const tampilAnggota = anggota.slice(0, MAKS_TAMPIL);
  const sisa = anggota.slice(MAKS_TAMPIL);

  return (
    <div className={k.halaman}>
      {kepala}
      {nKembar || nUkuran ? (
        <BannerGalat
          aksi={
            barisMasalah >= 0 ? (
              <button type="button" className={g.keBaris} onClick={() => {
                const kel = KELOMPOK[barisMasalah];
                if (galatNama[kel.id]) refInput.current[kel.id]?.focus();
                else { pilihKelompok(kel.id); refBaris.current[kel.id]?.scrollIntoView({ block: "center" }); }
              }}>Ke baris {barisMasalah + 1}</button>
            ) : null
          }
        >
          Perbaiki dulu: {[nKembar ? `${nKembar} nama kembar` : "", nUkuran ? `${nUkuran} kelompok yang tidak 9 sampai 11 orang` : ""].filter(Boolean).join(" dan ")}.
        </BannerGalat>
      ) : (
        <div className={g.chips}>
          <Chip>{KELOMPOK.length} kelompok</Chip>
          <Chip>{totalOrang} peserta</Chip>
          <Chip nada={ukuran.every(ukuranWajar) ? "sukses" : "peringatan"}>{ukuranSama ? `Semua ${ukuran[0]} orang` : `${Math.min(...ukuran)} sampai ${Math.max(...ukuran)} orang`}</Chip>
        </div>
      )}

      <div className={g.tata}>
        <div className={g.tabel}>
          <div className={g.kolom} aria-hidden>
            <span className={g.kNo}>No</span>
            <span className={g.kNama}>Nama kelompok</span>
            <span className={g.kOrang}>Orang</span>
            <span className={g.kKoord}>Koordinator</span>
            <span className={g.kAksi}><span className={g.sr}>Aksi</span></span>
          </div>
          {KELOMPOK.map((kel, i) => {
            const n = ukuran[i];
            const aktif = kel.id === terpilih;
            const target = seret?.ke === kel.id && kel.id !== kelompokDari(s, seret.orang);
            const koord = s.koordinator[kel.id];
            const galat = galatNama[kel.id];
            return (
              <div
                key={kel.id}
                ref={(el) => { refBaris.current[kel.id] = el; }}
                className={gabung(g.baris, aktif && g.barisAktif, galat && g.barisGalat, target && g.barisTarget)}
                onDragOver={(e) => { if (seret && kel.id !== kelompokDari(s, seret.orang)) { e.preventDefault(); if (seret.ke !== kel.id) setSeret({ ...seret, ke: kel.id }); } }}
                onDragLeave={() => { if (seret?.ke === kel.id && keadaan !== "seret") setSeret({ ...seret, ke: null }); }}
                onDrop={(e) => { e.preventDefault(); if (seret && kel.id !== kelompokDari(s, seret.orang)) void pindah([seret.orang], kel.id); }}
              >
                <span className={g.kNo}><LencanaKelompok kelompok={{ ...kel, nama: s.nama[kel.id] }} ukuran={32} /></span>
                <span className={g.kNama}>
                  <input
                    ref={(el) => { refInput.current[kel.id] = el; }}
                    className={gabung(g.namaIsi, galat && g.namaGalat)}
                    value={draf[kel.id] ?? s.nama[kel.id]}
                    aria-label={`Nama kelompok ${kel.nomor}`}
                    aria-invalid={galat ? true : undefined}
                    aria-describedby={galat ? `galat-${kel.id}` : undefined}
                    maxLength={30}
                    onChange={(e) => setDraf((d) => ({ ...d, [kel.id]: e.target.value }))}
                    onBlur={() => void simpanNama(kel.id)}
                    onKeyDown={(e) => tombolNama(e, kel.id)}
                  />
                  {galat ? <span id={`galat-${kel.id}`} className={g.galatNama}>{galat}</span> : null}
                </span>
                <span className={g.kOrang}>
                  <Chip nada={ukuranWajar(target ? n + 1 : n) ? "sukses" : "peringatan"}>{target ? `${n} jadi ${n + 1}` : `${n} orang`}</Chip>
                </span>
                <span className={gabung(g.kKoord, g.redup)}>{koord ? panggilan(koord) : "Belum ada"}</span>
                <span className={g.kAksi}>
                  <Tombol varian="quiet" kecil onClick={() => pilihKelompok(kel.id)} aria-label={`Pindahkan anggota ${s.nama[kel.id]}`} aria-pressed={aktif}>Pindahkan</Tombol>
                </span>
                {target && seret ? (
                  <div className={g.kartuSeret} aria-hidden>
                    <Ikon nama="dots-six-vertical" ukuran={20} />
                    <Avatar inisial={cariOrang(seret.orang)?.inisial ?? ""} nama={namaOrang(seret.orang)} ukuran={32} />
                    <span className={g.kartuSeretNama}>{namaOrang(seret.orang)}</span>
                    <Chip nada="sukses">Lepas di {s.nama[kel.id]}</Chip>
                  </div>
                ) : null}
                {aktif && popover && centang.length === 1 ? (
                  <div className={g.popover} role="dialog" aria-label={`Pindahkan ${panggilan(centang[0])} ke`} onKeyDown={(e) => { if (e.key === "Escape") setPopover(false); }}>
                    <p className={g.popoverJudul}>Pindahkan {panggilan(centang[0])} ke</p>
                    <div role="radiogroup" aria-label="Kelompok tujuan" className={g.popoverDaftar}>
                      {KELOMPOK.filter((x) => x.id !== terpilih).map((x) => {
                        const jadi = s.anggota[x.id].length + 1;
                        return (
                          <label key={x.id} className={gabung(g.pilihTujuan, tujuanSatu === x.id && g.pilihTujuanAktif)}>
                            <input type="radio" name="tujuan-satu" className={g.sr} checked={tujuanSatu === x.id} onChange={() => setTujuanSatu(x.id)} />
                            <LencanaKelompok kelompok={{ ...x, nama: s.nama[x.id] }} ukuran={28} />
                            <span className={g.pilihTujuanNama}>{s.nama[x.id]}</span>
                            <Chip nada={ukuranWajar(jadi) ? "sukses" : "peringatan"}>jadi {jadi}</Chip>
                          </label>
                        );
                      })}
                    </div>
                    <Tombol penuh memuat={memuat} disabled={!tujuanSatu} onClick={() => tujuanSatu && void pindah(centang, tujuanSatu)}>Pindahkan</Tombol>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <aside className={g.panel} aria-label={`Anggota ${s.nama[terpilih]}`}>
          <div className={g.panelKepala}>
            <LencanaKelompok kelompok={{ ...kelTerpilih, nama: s.nama[terpilih] }} ukuran={40} />
            <div className={g.panelKepalaTeks}>
              <h2 className={teks.heading2}>{s.nama[terpilih]}</h2>
              <p className={g.redupKecil}>Kelompok {kelTerpilih.nomor} · {s.koordinator[terpilih] ? `koordinator ${panggilan(s.koordinator[terpilih]!)}` : "belum ada koordinator"}</p>
            </div>
          </div>
          <p className={g.anggotaJudul}>Anggota · {anggota.length}</p>
          <ul className={g.anggota} tabIndex={sisa.length ? 0 : undefined} aria-label={`Daftar anggota ${s.nama[terpilih]}`}>
            {[...tampilAnggota, ...sisa].map((id) => (
              <li
                key={id}
                className={gabung(g.orang, seret?.orang === id && g.orangDiseret)}
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); setSeret({ orang: id, ke: null }); }}
                onDragEnd={() => setSeret((x) => (x && keadaan !== "seret" ? null : x))}
              >
                <Avatar inisial={cariOrang(id)?.inisial ?? ""} nama={namaOrang(id)} ukuran={40} />
                <div className={g.orangTeks}>
                  <span className={g.orangNama}>{namaOrang(id)}</span>
                  <span className={g.redupKecil}>{subOrang(id)}</span>
                </div>
                <Centang
                  labelTersembunyi
                  label={`Pilih ${namaOrang(id)}`}
                  nyala={centang.includes(id)}
                  onUbah={(v) => { setPopover(false); setCentang((c) => (v ? [...c, id] : c.filter((x) => x !== id))); }}
                />
              </li>
            ))}
          </ul>
          {sisa.length ? <p className={g.redupKecil}>{sisa.length} anggota lain ada di bawah.</p> : null}
          <Tombol varian="quiet" onClick={() => { setCalonKoord(s.koordinator[terpilih]); setKoordinator(true); }}>Atur koordinator</Tombol>
          <Tombol penuh disabled={centang.length === 0} onClick={bukaPindah}>{centang.length ? `Pindahkan ${centang.length} orang` : "Pindahkan terpilih"}</Tombol>
        </aside>
      </div>

      <Dialog
        terbuka={massal}
        onTutup={() => setMassal(false)}
        judul={`Pindahkan ${centang.length} orang ke ${s.nama[tujuanMassal]}`}
        kaki={(() => {
          const asal = s.anggota[terpilih].length - centang.length;
          const ke = s.anggota[tujuanMassal].length + centang.length;
          return (
            <>
              <Tombol varian="quiet" onClick={() => setMassal(false)}>Batal</Tombol>
              <Tombol memuat={memuat} onClick={() => void pindah(centang, tujuanMassal)}>{ukuranWajar(asal) && ukuranWajar(ke) ? "Pindahkan" : "Tetap pindahkan"}</Tombol>
            </>
          );
        })()}
      >
        <div className={g.dialogIsi}>
          <p>{centang.map(namaOrang).join(", ")}</p>
          <Pilihan label="Kelompok tujuan" value={tujuanMassal} onChange={(e) => setTujuanMassal(e.target.value as IdKelompok)} pilihan={KELOMPOK.filter((x) => x.id !== terpilih).map((x) => ({ nilai: x.id, label: s.nama[x.id] }))} />
          {(() => {
            const baris = [
              { nama: s.nama[terpilih], dari: s.anggota[terpilih].length, jadi: s.anggota[terpilih].length - centang.length },
              { nama: s.nama[tujuanMassal], dari: s.anggota[tujuanMassal].length, jadi: s.anggota[tujuanMassal].length + centang.length },
            ];
            const luar = baris.some((b) => !ukuranWajar(b.jadi));
            return (
              <>
                <div className={gabung(g.ukuranKotak, luar && g.ukuranKotakLuar)}>
                  {baris.map((b) => (
                    <div key={b.nama} className={g.ukuranBaris}>
                      <span className={g.ukuranNama}>{b.nama}</span>
                      <span className={g.redupKecil}>{b.dari} jadi {b.jadi}</span>
                      {b.jadi < 9 ? <span className={g.ukuranCatatan}>Kurang dari 9</span> : b.jadi > 11 ? <span className={g.ukuranCatatan}>Lebih dari 11</span> : <span className={g.ukuranPas}>Pas</span>}
                    </div>
                  ))}
                </div>
                {luar ? <p className={g.teksKecil}>Ukuran di luar 9 sampai 11. Tetap bisa dipindahkan.</p> : null}
              </>
            );
          })()}
        </div>
      </Dialog>

      <Dialog
        terbuka={koordinator}
        onTutup={() => setKoordinator(false)}
        judul={`Koordinator ${s.nama[terpilih]}`}
        kaki={
          <>
            <Tombol varian="quiet" onClick={() => setKoordinator(false)}>Batal</Tombol>
            <Tombol memuat={memuat} disabled={!calonKoord} onClick={simpanKoordinator}>Simpan koordinator</Tombol>
          </>
        }
      >
        <p>Pilih satu anggota. Satu kelompok punya satu koordinator.</p>
        <div role="radiogroup" aria-label="Koordinator" className={g.daftarKoord}>
          {anggota.map((id) => (
            <Centang key={id} jenis="radio" nama="koordinator" label={namaOrang(id)} keterangan={subOrang(id)} nyala={calonKoord === id} onUbah={() => setCalonKoord(id)} />
          ))}
        </div>
      </Dialog>
      {tos}
    </div>
  );
}
