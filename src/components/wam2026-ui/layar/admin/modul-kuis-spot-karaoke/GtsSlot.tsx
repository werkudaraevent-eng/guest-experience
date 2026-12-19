"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Input, Progres, Switch, TabSegmen, Tombol } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { admin } from "../../rute";
import { Dialog, IkonAksi, KartuAdmin, Laci, Pilihan, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BERKAS_CONTOH, KEPING, SESI_GTS, labelSlotPanjang, type AturanPoin, type IdSesiGts, type SlotGts } from "./data-lokal";
import { BannerGalat, HalamanModul, InputHitung, KotakFoto, TombolTeks } from "./KomponenLokal";
import { KET_GTS, REMAH_GTS } from "./GtsDaftar";
import { dataGtsAwal, slotSiap, slotTerisi, terapkanDemoGts, tokoGts, useToko } from "./toko";
import g from "./gts.module.css";

/*
 * Admin Guess the Spot · Slot sesi (92459). Keadaan: Slot kosong (102338), Kosongkan slot (102136), Poin dan target (92676),
 * Unggah foto satu slot (102540), Unggah banyak progres (102792), Unggah gagal dan coba lagi (103044), Ubah slot (101884).
 * Unggahan hanya tiruan di memori: berkas dipratinjau lewat URL.createObjectURL, tidak dikirim ke mana pun.
 */

const MAKS_BERKAS = 5;
const kosongkanSemua = () => ({ ...dataGtsAwal(), slot: { 1: [null, null, null, null, null], 2: [null, null, null, null, null] } });

type StatusBerkas = "menunggu" | "proses" | "selesai" | "gagal";
type Berkas = { nama: string; slot: number; persen: number; status: StatusBerkas; url?: string; gagalSekali?: boolean };

const buatUrl = (f: File) => (typeof URL.createObjectURL === "function" ? URL.createObjectURL(f) : undefined);
const labelBaris = (t: number) => `${labelSlotPanjang(t)} · ${KEPING[t]} keping`;

export function GtsSlot({ param }: PropsLayar) {
  const sesi: IdSesiGts = param.sesi === "2" ? 2 : 1;
  const infoSesi = SESI_GTS.find((s) => s.nomor === sesi) ?? SESI_GTS[0];
  const keadaan = useKeadaanDemo();
  const router = useRouter();
  const d = useToko(tokoGts);
  const [tos, tampilTos] = useTos();
  const slot = d.slot[sesi];
  const terisi = slotTerisi(d, sesi);

  const [kosongkan, setKosongkan] = useState<number | null>(null);
  const [laciPoin, setLaciPoin] = useState(false);
  const [unggahDi, setUnggahDi] = useState<number | null>(null);
  const [berkas, setBerkas] = useState<Berkas[] | null>(null);
  const [ubahDi, setUbahDi] = useState<number | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    if (keadaan === "kosong") terapkanDemoGts("kosong-slot", kosongkanSemua);
    else terapkanDemoGts(null, null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); efek ini juga mengubah toko GTS lewat terapkanDemoGts
    if (keadaan === "kosongkan") setKosongkan(1);
    if (keadaan === "poin") setLaciPoin(true);
    if (keadaan === "unggah") setUnggahDi(2);
    if (keadaan === "ubah") setUbahDi(2);
    if (keadaan === "unggah-progres") {
      setUnggahDi(0);
      setBerkas(BERKAS_CONTOH.map((nama, i) => ({ nama, slot: i, persen: i < 2 ? 1 : i === 2 ? 0.64 : 0, status: i < 2 ? "selesai" : i === 2 ? "proses" : "menunggu" })));
    }
    if (keadaan === "unggah-gagal") {
      setUnggahDi(0);
      setBerkas(BERKAS_CONTOH.map((nama, i) => ({ nama, slot: i, persen: i === 2 ? 0.4 : 1, status: i === 2 ? "gagal" : "selesai", gagalSekali: true })));
    }
  }, [keadaan]);

  /* Progres tiruan: satu berkas berjalan dalam satu waktu. Berkas ketiga gagal sekali di keadaan demo unggah-gagal. */
  useEffect(() => {
    if (!berkas) return;
    const i = berkas.findIndex((b) => b.status === "proses" || b.status === "menunggu");
    if (i < 0) return;
    const t = setTimeout(() => {
      setBerkas((daftar) => {
        if (!daftar) return daftar;
        return daftar.map((b, j) => {
          if (j !== i) return b;
          if (b.status === "menunggu") return { ...b, status: "proses", persen: 0.08 };
          const persen = Math.min(1, b.persen + 0.18);
          if (keadaan === "unggah-gagal" && b.slot === 2 && !b.gagalSekali && persen > 0.4) return { ...b, status: "gagal", persen: 0.4, gagalSekali: true };
          return persen >= 1 ? { ...b, status: "selesai", persen: 1 } : { ...b, persen };
        });
      });
    }, 260);
    return () => clearTimeout(t);
  }, [berkas, keadaan]);

  const tutupUnggah = () => { setUnggahDi(null); setBerkas(null); };

  const mulaiUnggah = (files: File[]) => {
    if (unggahDi === null || files.length === 0) return;
    const pilihan = files.slice(0, MAKS_BERKAS);
    const awal = pilihan.length === 1 ? unggahDi : 0;
    setBerkas(pilihan.map((f, i) => ({ nama: f.name, slot: Math.min(4, awal + i), persen: 0, status: "menunggu", url: buatUrl(f) })));
  };

  const cobaLagi = (i: number) => setBerkas((daftar) => daftar?.map((b, j) => (j === i ? { ...b, status: "menunggu", persen: 0 } : b)) ?? null);

  const simpanUnggahan = () => {
    if (!berkas) return;
    const jadi = berkas.filter((b) => b.status === "selesai");
    tokoGts.ubah((x) => {
      const baru = [...x.slot[sesi]];
      jadi.forEach((b) => {
        const lama = baru[b.slot];
        baru[b.slot] = lama ? { ...lama, foto: b.url ?? lama.foto } : { nama: "", pengecoh: ["", "", ""], jenis: "", lokasi: "", tahukah: "", foto: b.url };
      });
      return { ...x, slot: { ...x.slot, [sesi]: baru } };
    });
    tampilTos(`${jadi.length} foto tersimpan ke slot.`);
    tutupUnggah();
  };

  const kosongkanSlot = () => {
    if (kosongkan === null) return;
    const nama = slot[kosongkan]?.nama;
    tokoGts.ubah((x) => ({ ...x, slot: { ...x.slot, [sesi]: x.slot[sesi].map((s, i) => (i === kosongkan ? null : s)) } }));
    tampilTos(`${nama ?? "Slot"} keluar dari ${labelSlotPanjang(kosongkan).toLowerCase()}.`);
    setKosongkan(null);
  };

  const simpanSemua = async () => {
    setMenyimpan(true);
    await simpanTiruan(false, 500);
    setMenyimpan(false);
    tampilTos(terisi === 5 ? `Slot Sesi ${sesi} tersimpan.` : `Slot Sesi ${sesi} tersimpan. Sesi belum bisa dibuka sebelum 5 slot terisi.`);
  };

  const pertamaKosong = slot.findIndex((s) => !s);

  return (
    <HalamanModul remah={REMAH_GTS} judul="Guess the Spot" keterangan={KET_GTS} tab={TAB_MODUL_ACARA} aksi={<Tombol onClick={simpanSemua} memuat={menyimpan}>Simpan slot</Tombol>}>
      <KartuAdmin aria-labelledby="judul-slot">
        <div className={g.slotKepala}>
          <div className={g.slotKepalaTeks}>
            <h2 id="judul-slot" className={teks.title}>Slot {infoSesi.judul}</h2>
            <p className={g.redup}>
              {terisi} dari 5 slot terisi. {terisi === 5 ? "Keping bertambah tiap tingkat, dari 16 sampai 64." : "Sesi belum bisa dibuka sebelum 5 slot terisi."}
            </p>
          </div>
          <div className={g.slotAlat}>
            <TabSegmen<"1" | "2"> label="Pilih sesi" nilai={String(sesi) as "1" | "2"} onPilih={(v) => router.push(admin(`modul-acara/guess-the-spot/slot/${v}`))} pilihan={[{ nilai: "1", label: "Sesi 1" }, { nilai: "2", label: "Sesi 2" }]} />
            <TombolTeks gelap onClick={() => setLaciPoin(true)}>Poin dan target</TombolTeks>
          </div>
        </div>

        {slot.every((s) => !s) ? (
          <div className={g.kotakPutus}>
            <span className={g.kotakPutusLingkar} aria-hidden><Ikon nama="images" ukuran={32} /></span>
            <h3 className={teks.title}>Sesi {sesi} belum punya foto</h3>
            <p className={g.redup}>Isi 5 slot: 4 tingkat dan 1 bonus. Pilih foto dari bank foto atau unggah foto baru.</p>
            <Tombol onClick={() => setUnggahDi(0)}>Isi slot tingkat 1</Tombol>
          </div>
        ) : (
          <div className={gayaAdmin.tabelWadah}>
            <table className={gayaAdmin.tabel}>
              <thead>
                <tr><th scope="col">Tingkat</th><th scope="col">Foto</th><th scope="col">Nama spot (jawaban)</th><th scope="col">Pengecoh</th><th scope="col">Status</th><th scope="col">Aksi</th></tr>
              </thead>
              <tbody>
                {slot.map((s, t) => {
                  const lb = labelSlotPanjang(t).toLowerCase();
                  return (
                    <tr key={t}>
                      <td className={g.tingkat}>{labelBaris(t)}</td>
                      <td><KotakFoto foto={s?.foto} alt={s?.nama ? `Foto ${s.nama}` : `Slot ${lb} belum ada foto`} lebar={48} tinggi={48} /></td>
                      <td>{s?.nama || <span className={g.redup}>Belum diisi</span>}</td>
                      <td>{s && s.pengecoh.some(Boolean) ? s.pengecoh.filter(Boolean).join(", ") : <span className={g.redup}>Belum diisi</span>}</td>
                      <td>{slotSiap(s) ? <Chip nada="sukses" ikon="check-circle">Siap</Chip> : s ? <Chip nada="peringatan" ikon="warning-circle">Belum lengkap</Chip> : <Chip ikon="clock">Kosong</Chip>}</td>
                      <td>
                        <div className={gayaAdmin.aksiSel}>
                          {s ? (
                            <>
                              <IkonAksi ikon="pencil-simple" label={`Ubah slot ${lb}`} onClick={() => setUbahDi(t)} />
                              <IkonAksi ikon="trash" label={`Kosongkan slot ${lb}`} onClick={() => setKosongkan(t)} />
                            </>
                          ) : (
                            <IkonAksi ikon="export" label={`Unggah foto slot ${lb}`} onClick={() => setUnggahDi(t)} />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {slot.some(Boolean) ? (
          <p className={g.redup}>Tiap slot satu foto dengan 4 pilihan jawaban: nama spot yang benar dan 3 pengecoh. Teks Tahukah kamu tampil sesudah peserta menjawab.</p>
        ) : null}
        {pertamaKosong > 0 && slot.some(Boolean) ? (
          <div><Tombol varian="secondary" onClick={() => setUnggahDi(pertamaKosong)}>Isi slot {labelSlotPanjang(pertamaKosong).toLowerCase()}</Tombol></div>
        ) : null}
      </KartuAdmin>

      <Dialog
        terbuka={kosongkan !== null}
        onTutup={() => setKosongkan(null)}
        judul={`Kosongkan slot ${kosongkan !== null ? labelSlotPanjang(kosongkan).toLowerCase() : ""}?`}
        kaki={<><Tombol varian="secondary" onClick={() => setKosongkan(null)}>Batal</Tombol><Tombol varian="danger" onClick={kosongkanSlot}>Kosongkan slot</Tombol></>}
      >
        {kosongkan !== null ? `${slot[kosongkan]?.nama ?? "Spot ini"} keluar dari slot ${labelSlotPanjang(kosongkan).toLowerCase()} Sesi ${sesi}. Fotonya tetap ada di bank foto. Sesi ${sesi} belum bisa dibuka sampai slot ini terisi lagi.` : null}
      </Dialog>

      <LaciPoin terbuka={laciPoin} sesi={sesi} onTutup={() => setLaciPoin(false)} onSimpan={() => { setLaciPoin(false); tampilTos("Poin dan target tersimpan."); }} />

      <LaciUnggah
        terbuka={unggahDi !== null}
        sesi={sesi}
        slotDi={unggahDi ?? 0}
        berkas={berkas}
        onTutup={tutupUnggah}
        onPilih={mulaiUnggah}
        onCobaLagi={cobaLagi}
        onSimpan={simpanUnggahan}
      />

      <LaciUbahSlot
        terbuka={ubahDi !== null}
        sesi={sesi}
        tingkat={ubahDi ?? 0}
        slot={ubahDi !== null ? slot[ubahDi] : null}
        onTutup={() => setUbahDi(null)}
        onSimpan={(baru) => {
          const t = ubahDi ?? 0;
          tokoGts.ubah((x) => ({ ...x, slot: { ...x.slot, [sesi]: x.slot[sesi].map((s, i) => (i === t ? baru : s)) } }));
          setUbahDi(null);
          tampilTos(`Slot ${labelSlotPanjang(t).toLowerCase()} tersimpan.`);
        }}
      />
      {tos}
    </HalamanModul>
  );
}

/* Laci Poin dan target (92676) */
function LaciPoin({ terbuka, sesi, onTutup, onSimpan }: { terbuka: boolean; sesi: IdSesiGts; onTutup: () => void; onSimpan: () => void }) {
  const d = useToko(tokoGts);
  const [poin, setPoin] = useState<AturanPoin[]>(d.poin[sesi]);
  const [satuKali, setSatuKali] = useState(d.satuKali);
  const [memuat, setMemuat] = useState(false);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, sesi });
  if (lalu.terbuka !== terbuka || lalu.sesi !== sesi) {
    setLalu({ terbuka, sesi });
    if (terbuka) { setPoin(d.poin[sesi].map((p) => ({ ...p }))); setSatuKali(d.satuKali); }
  }

  const ubah = (i: number, k: keyof AturanPoin, v: string) => setPoin((p) => p.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const simpan = async () => {
    setMemuat(true);
    await simpanTiruan(false, 500);
    tokoGts.ubah((x) => ({ ...x, poin: { ...x.poin, [sesi]: poin }, satuKali }));
    setMemuat(false);
    onSimpan();
  };
  const KOLOM: { k: keyof AturanPoin; label: string; mode: "numeric" | "text" }[] = [
    { k: "target", label: "Target", mode: "text" },
    { k: "susunCepat", label: "Susun cepat", mode: "numeric" },
    { k: "susunLewat", label: "Susun lewat", mode: "numeric" },
    { k: "tebakBenar", label: "Tebak benar", mode: "numeric" },
  ];
  return (
    <Laci
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Poin dan target"
      keterangan={`Sesi ${sesi} · berlaku untuk tingkat 1 sampai 4 dan bonus`}
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol onClick={simpan} memuat={memuat}>Simpan poin dan target</Tombol></>}
    >
      <div className={g.poinWadah}>
        <table className={g.poin}>
          <thead><tr><th scope="col">Tingkat</th>{KOLOM.map((c) => <th key={c.k} scope="col">{c.label}</th>)}</tr></thead>
          <tbody>
            {poin.map((p, i) => {
              const lb = i === 4 ? `Bonus · ${KEPING[i]}` : `Tingkat ${i + 1} · ${KEPING[i]}`;
              return (
                <tr key={i}>
                  <td>{lb}</td>
                  {KOLOM.map((c) => (
                    <td key={c.k}>
                      <input className={g.poinIsi} inputMode={c.mode} value={p[c.k]} aria-label={`${c.label} ${lb}`} onChange={(e) => ubah(i, c.k, e.target.value)} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={g.redup}>Angka bawaan masih draf. Poin sesi tidak dibatasi: jumlah semua tingkat apa adanya. Poin kelompok rata-rata anggota yang ikut.</p>
      <div className={gayaAdmin.barisSaklar}>
        <div className={gayaAdmin.barisSaklarTeks}>
          <span className={teks.title}>Satu kali jawab per foto</span>
          <span className={g.redup}>Jawaban tidak bisa diubah. Tebakan salah +0, tidak mengurangi poin.</span>
        </div>
        <Switch nyala={satuKali} onUbah={setSatuKali} label="Satu kali jawab per foto" />
      </div>
    </Laci>
  );
}

/* Laci Unggah foto (102540), progres (102792), gagal dan coba lagi (103044) */
function LaciUnggah({ terbuka, sesi, slotDi, berkas, onTutup, onPilih, onCobaLagi, onSimpan }: {
  terbuka: boolean; sesi: IdSesiGts; slotDi: number; berkas: Berkas[] | null; onTutup: () => void; onPilih: (f: File[]) => void; onCobaLagi: (i: number) => void; onSimpan: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [seret, setSeret] = useState(false);

  if (berkas) {
    const selesai = berkas.filter((b) => b.status === "selesai").length;
    const gagal = berkas.filter((b) => b.status === "gagal").length;
    const jalan = berkas.some((b) => b.status === "proses" || b.status === "menunggu");
    const ket = `Sesi ${sesi} · ${selesai} dari ${berkas.length} terunggah${gagal ? `, ${gagal} gagal` : ""}`;
    const labelSimpan = gagal ? `Simpan ${selesai} foto` : "Simpan ke slot";
    return (
      <Laci
        terbuka={terbuka}
        onTutup={onTutup}
        judul={`Unggah ${berkas.length} foto`}
        keterangan={ket}
        kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol onClick={onSimpan} disabled={jalan || selesai === 0}>{labelSimpan}</Tombol></>}
      >
        {gagal ? <BannerGalat>{gagal} foto gagal terunggah. Foto lain sudah aman, coba lagi untuk yang gagal.</BannerGalat> : null}
        <ul className={g.berkasDaftar} aria-live="polite">
          {berkas.map((b, i) => (
            <li key={i} className={b.status === "gagal" ? `${g.berkasBaris} ${g.berkasBarisGagal}` : g.berkasBaris}>
              <KotakFoto foto={b.url} alt={`Pratinjau ${b.nama}`} lebar={48} tinggi={48} />
              <div className={g.berkasTeks}>
                <span className={g.berkasNama}>{labelSlotPanjang(b.slot)} · {b.nama}</span>
                {b.status === "gagal" ? (
                  <span className={g.berkasGalat}>Sambungan terputus. Foto ini belum tersimpan.</span>
                ) : (
                  <div className={g.berkasBar}>
                    <Progres nilai={b.persen} label={`Unggah ${b.nama}`} />
                    {b.status === "proses" ? <span className={g.berkasPersen}>{Math.round(b.persen * 100)}%</span> : null}
                  </div>
                )}
              </div>
              <div className={g.berkasStatus}>
                {b.status === "selesai" ? <Chip nada="sukses" ikon="check-circle">Terunggah</Chip> : null}
                {b.status === "menunggu" ? <Chip ikon="hourglass-medium">Menunggu</Chip> : null}
                {b.status === "gagal" ? <><Chip nada="bahaya" ikon="warning-circle">Gagal</Chip><TombolTeks gelap onClick={() => onCobaLagi(i)}>Coba lagi</TombolTeks></> : null}
              </div>
            </li>
          ))}
        </ul>
      </Laci>
    );
  }

  const jatuh = (e: DragEvent) => {
    e.preventDefault();
    setSeret(false);
    onPilih(Array.from(e.dataTransfer.files).filter((f) => /image\/(jpeg|png)/.test(f.type)));
  };

  return (
    <Laci
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Unggah foto"
      keterangan={`Slot ${labelSlotPanjang(slotDi).toLowerCase()} · Sesi ${sesi}`}
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol disabled>Unggah</Tombol></>}
    >
      <div
        className={seret ? `${g.dropzone} ${g.dropzoneAktif}` : g.dropzone}
        onDragOver={(e) => { e.preventDefault(); setSeret(true); }}
        onDragLeave={() => setSeret(false)}
        onDrop={jatuh}
      >
        <span className={g.dropLingkar} aria-hidden><Ikon nama="export" ukuran={32} /></span>
        <p className={g.dropJudul}>Seret foto ke sini</p>
        <p className={g.redup}>atau pilih dari komputer. JPG atau PNG, sisi terpendek minimal 1080 px.</p>
        <Tombol varian="secondary" onClick={() => ref.current?.click()}>Pilih foto</Tombol>
        <input ref={ref} type="file" accept="image/jpeg,image/png" multiple hidden aria-label="Pilih berkas foto" onChange={(e) => onPilih(Array.from(e.target.files ?? []))} />
      </div>
      <p className={g.redup}>Bisa pilih sampai 5 foto sekaligus, satu untuk tiap slot sesuai urutan tingkat.</p>
    </Laci>
  );
}

/* Laci Ubah slot (101884) */
function LaciUbahSlot({ terbuka, sesi, tingkat, slot, onTutup, onSimpan }: {
  terbuka: boolean; sesi: IdSesiGts; tingkat: number; slot: SlotGts | null; onTutup: () => void; onSimpan: (s: SlotGts) => void;
}) {
  const bank = useToko(tokoGts).bank.filter((b) => b.sesi === sesi);
  const ref = useRef<HTMLInputElement>(null);
  const [d, setD] = useState<SlotGts | null>(slot);
  const [pilihBank, setPilihBank] = useState(false);
  const [coba, setCoba] = useState(false);
  const [memuat, setMemuat] = useState(false);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, slot });
  if (lalu.terbuka !== terbuka || lalu.slot !== slot) {
    setLalu({ terbuka, slot });
    if (terbuka) { setD(slot ? { ...slot, pengecoh: [...slot.pengecoh] as SlotGts["pengecoh"] } : null); setPilihBank(false); setCoba(false); }
  }

  const semua = d ? [d.nama, ...d.pengecoh].map((x) => x.trim().toLowerCase()) : [];
  const sah = !!d && semua.every(Boolean) && new Set(semua).size === 4;

  const simpan = async () => {
    setCoba(true);
    if (!d || !sah) return;
    setMemuat(true);
    await simpanTiruan(false, 500);
    setMemuat(false);
    onSimpan({ ...d, nama: d.nama.trim(), pengecoh: d.pengecoh.map((p) => p.trim()) as SlotGts["pengecoh"], tahukah: d.tahukah.trim() });
  };

  const dariBank = (id: string) => {
    const b = bank.find((x) => x.id === id);
    if (!b || !d) return;
    const pengecoh = b.pilihan.filter((_, i) => i !== b.benar) as SlotGts["pengecoh"];
    setD({ ...d, nama: b.pilihan[b.benar], pengecoh, foto: b.foto });
    setPilihBank(false);
  };

  return (
    <Laci
      terbuka={terbuka}
      onTutup={onTutup}
      judul={`Ubah slot ${labelSlotPanjang(tingkat).toLowerCase()}`}
      keterangan={`Sesi ${sesi} · ${KEPING[tingkat]} keping`}
      kaki={<><Tombol varian="secondary" onClick={onTutup}>Batal</Tombol><Tombol onClick={simpan} memuat={memuat}>Simpan slot</Tombol></>}
    >
      {d ? (
        <>
          <div className={g.kelompokIsian}>
            <p className={g.labelKecil}>Foto</p>
            <div className={g.fotoSlot}>
              <KotakFoto foto={d.foto} alt={d.nama ? `Foto ${d.nama}` : "Foto slot"} lebar={160} tinggi={120} />
              <div className={g.fotoSlotAksi}>
                <p className={g.redup}>JPG atau PNG, sisi terpendek minimal 1080 px. Tanpa tulisan nama tempat.</p>
                <div className={g.fotoSlotTombol}>
                  <Tombol varian="secondary" onClick={() => ref.current?.click()}>Ganti foto</Tombol>
                  <TombolTeks gelap aria-expanded={pilihBank} onClick={() => setPilihBank((x) => !x)}>Pilih dari bank</TombolTeks>
                  <input ref={ref} type="file" accept="image/jpeg,image/png" hidden aria-label="Pilih berkas foto slot" onChange={(e) => { const f = e.target.files?.[0]; if (f) setD({ ...d, foto: buatUrl(f) }); }} />
                </div>
              </div>
            </div>
            {pilihBank ? (
              <Pilihan label="Spot dari bank foto" value="" onChange={(e) => dariBank(e.target.value)} pilihan={[{ nilai: "", label: "Pilih spot" }, ...bank.map((b) => ({ nilai: b.id, label: b.nama }))]} />
            ) : null}
          </div>
          <div className={gayaAdmin.duaKolom}>
            <Input label="Nama spot (jawaban benar)" value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} galat={coba && !d.nama.trim() ? "Tulis nama spot." : undefined} />
            <div className={g.bacaSaja}>
              <span className={g.labelKecil}>Tingkat</span>
              <span className={g.bacaSajaNilai}>{labelBaris(tingkat)}</span>
            </div>
          </div>
          <fieldset className={g.kelompokIsian}>
            <legend className={g.labelKecil}>Pilihan pengecoh (3)</legend>
            {d.pengecoh.map((p, i) => (
              <input key={i} className={g.opsiIsi} value={p} aria-label={`Pengecoh ${i + 1}`} onChange={(e) => { const x = [...d.pengecoh] as SlotGts["pengecoh"]; x[i] = e.target.value; setD({ ...d, pengecoh: x }); }} />
            ))}
            {coba && !sah ? <p className={g.galat} role="alert">Isi tiga pengecoh yang berbeda dari jawaban dan satu sama lain.</p> : null}
          </fieldset>
          <div className={gayaAdmin.duaKolom}>
            <Input label="Jenis" value={d.jenis} onChange={(e) => setD({ ...d, jenis: e.target.value })} />
            <Input label="Lokasi" value={d.lokasi} onChange={(e) => setD({ ...d, lokasi: e.target.value })} />
          </div>
          <InputHitung label="Tahukah kamu" nilai={d.tahukah} onUbah={(v) => setD({ ...d, tahukah: v })} maks={160} multibaris />
          <p className={g.redup}>1 sampai 2 kalimat, paling banyak 160 karakter. Tampil sesudah peserta menjawab.</p>
        </>
      ) : null}
    </Laci>
  );
}
