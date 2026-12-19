"use client";

import { useEffect, useRef, useState } from "react";
import { PESERTA, cariOrang, type CaraMenilai, type StatusVote } from "../../../data";
import type { IconName } from "../../../ui/Ikon";
import { Input, Switch, Tombol } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import {
  Dialog, HalamanKelola, IkonAksi, KartuAdmin, KepalaKartu, Laci, MemuatBaris, MemuatKartu, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan,
  useKeadaanDemo, useTos,
} from "../bersama/Kerangka";
import { BannerLokal, BarisSaklar, CentangBulat, ChipPilihan, DaftarSunting, KartuKosong, StatusIkon, type NadaStatus } from "./BersamaLokal";
import {
  FORM_SESI_BARU, LABEL_CARA, LABEL_PEMILIH, SESI_VOTE_AWAL, TEKS_VOTE, teksPemilih, teksPilihan,
  type FormVote, type IdPemilih, type JenisPilihan, type SesiAdmin,
} from "./data-lokal";
import s from "./vote.module.css";

/*
 * Admin Vote (34b): 109896 Daftar, 110090 Sesi baru, 110458 Ubah Karaoke (cara menilai),
 * 110825 Ubah Karaoke (pemilih dan hasil), 111194 Hapus sesi, 111398 Duplikat, 111620 Kosong,
 * 111702 Memuat, 111808 Gagal simpan. Semua perubahan di memori.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const STATUS: Record<StatusVote, { label: string; nada: NadaStatus; ikon: IconName }> = {
  dibuka: { label: "Dibuka", nada: "primary", ikon: "timer" },
  siap: { label: "Siap", nada: "netral", ikon: "clock" },
  draf: { label: "Draf", nada: "peringatan", ikon: "hourglass-medium" },
  ditutup: { label: "Ditutup", nada: "netral", ikon: "lock-simple" },
  selesai: { label: "Selesai", nada: "sukses", ikon: "check-circle" },
};
const URUT_PEMILIH: IdPemilih[] = ["bod", "semua", "panitia"];
const angkaBobot = (t: string) => Number((t.match(/\d+/) ?? ["0"])[0]);

type LaciBuka = { mode: "baru" } | { mode: "ubah"; id: string; bagian: "cara" | "pemilih"; gagal?: boolean } | null;

export function Vote(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [sesi, setSesi] = useState<SesiAdmin[]>(SESI_VOTE_AWAL);
  const [laci, setLaci] = useState<LaciBuka>(null);
  const [hapus, setHapus] = useState<string | null>(null);
  const [duplikat, setDuplikat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const sudahDemo = useRef<string | null>(null);

  const gandakan = (id: string) => {
    setSesi((d) => {
      const i = d.findIndex((x) => x.id === id);
      if (i < 0) return d;
      const asal = d[i];
      const judul = `${asal.judul} (salinan)`;
      const salinan: SesiAdmin = { ...asal, id: `${asal.id}-salinan-${Date.now()}`, judul, statusAdmin: "draf", form: { ...asal.form, judul } };
      return [...d.slice(0, i + 1), salinan, ...d.slice(i + 1)];
    });
    setDuplikat(sesi.find((x) => x.id === id)?.judul ?? null);
  };

  useEffect(() => {
    if (sudahDemo.current === keadaan) return;
    sudahDemo.current = keadaan;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keadaan demo dari ?keadaan= baru ada sesudah mount (hidrasi); dijaga ref sudahDemo dan memanggil gandakan()
    if (keadaan === "sesi-baru") setLaci({ mode: "baru" });
    else if (keadaan === "ubah-karaoke") setLaci({ mode: "ubah", id: "karaoke-battle", bagian: "cara" });
    else if (keadaan === "ubah-karaoke-pemilih") setLaci({ mode: "ubah", id: "karaoke-battle", bagian: "pemilih" });
    else if (keadaan === "gagal-simpan") setLaci({ mode: "ubah", id: "karaoke-battle", bagian: "pemilih", gagal: true });
    else if (keadaan === "hapus") setHapus("foto-terbaik");
    else if (keadaan === "duplikat") gandakan("kostum-terbaik");
    else if (keadaan === "kosong") setSesi([]);
    else if (keadaan === "memuat") setMemuat(true);
    // gandakan hanya dipanggil sekali per keadaan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keadaan]);

  const sesiUbah = laci?.mode === "ubah" ? sesi.find((x) => x.id === laci.id) : undefined;
  const sesiHapus = sesi.find((x) => x.id === hapus);

  const simpan = (form: FormVote) => {
    const baris = { pilihan: teksPilihan(form), pemilih: teksPemilih(form), cara: form.cara, masukKlasemen: form.masukKlasemen, judul: form.judul };
    if (laci?.mode === "ubah") {
      setSesi((d) => d.map((x) => (x.id === laci.id ? { ...x, ...baris, form } : x)));
      tampilkanTos("Sesi vote tersimpan");
    } else {
      const baru: SesiAdmin = {
        ...SESI_VOTE_AWAL[0], ...baris, id: `sesi-${Date.now()}`, statusAdmin: "draf", statusPanitia: "Belum dibuka", keterangan: "", form,
      };
      setSesi((d) => [...d, baru]);
      tampilkanTos("Sesi tersimpan sebagai draf");
    }
    setLaci(null);
  };

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Modul acara", "Vote"]}
      judul="Vote"
      keterangan="Sesi vote untuk Karaoke Battle dan keperluan lain: pemilih, cara menilai, jendela waktu, dan hasil."
      aksi={<Tombol onClick={() => setLaci({ mode: "baru" })}>Sesi vote baru</Tombol>}
      tab={TAB_MODUL_ACARA}
    >
      {memuat ? (
        <div className={s.memuat} aria-busy="true">
          <MemuatKartu label="Memuat sesi vote" />
          {[0, 1, 2, 3].map((i) => <MemuatBaris key={i} label="Memuat sesi" />)}
        </div>
      ) : (
        <>
          {sesi.length > 0 ? <BannerLokal jenis="info">{TEKS_VOTE.info}</BannerLokal> : null}
          {duplikat ? (
            <BannerLokal jenis="sukses">{duplikat} diduplikat sebagai draf. Ubah judul dan pilihan sebelum dibuka.</BannerLokal>
          ) : null}
          {sesi.length === 0 ? (
            <KartuKosong ikon="users-three" judul="Belum ada sesi vote" isi={TEKS_VOTE.kosong} />
          ) : (
            <KartuAdmin className={s.kartuTabel}>
              <KepalaKartu judul={`Sesi vote · ${sesi.length}`} keterangan={TEKS_VOTE.sub} />
              <div className={gayaAdmin.tabelWadah}>
                <table className={gabung(gayaAdmin.tabel, s.tabel)}>
                  <thead>
                    <tr><th>Sesi</th><th>Pilihan dan cara menilai</th><th>Pemilih</th><th>Status</th><th>Aksi</th></tr>
                  </thead>
                  <tbody>
                    {sesi.map((x) => {
                      const st = STATUS[x.statusAdmin];
                      return (
                        <tr key={x.id}>
                          <td>
                            <p className={s.sesiJudul}>{x.judul}</p>
                            <p className={s.sesiSub}>{x.masukKlasemen ? "Masuk klasemen" : "Tidak masuk klasemen"}</p>
                          </td>
                          <td>{x.pilihan}</td>
                          <td>{x.pemilih}</td>
                          <td><StatusIkon nada={st.nada} ikon={st.ikon}>{st.label}</StatusIkon></td>
                          <td>
                            <div className={s.aksi}>
                              <IkonAksi ikon="pencil-simple" label={`Ubah ${x.judul}`} onClick={() => setLaci({ mode: "ubah", id: x.id, bagian: "cara" })} />
                              <Tombol varian="quiet" aria-label={`Duplikat ${x.judul}`} onClick={() => gandakan(x.id)}>Duplikat</Tombol>
                              <IkonAksi ikon="trash" label={`Hapus ${x.judul}`} onClick={() => setHapus(x.id)} />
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
        </>
      )}

      {laci ? (
        <LaciVote
          key={laci.mode === "ubah" ? `${laci.id}-${laci.bagian}` : "baru"}
          awal={laci.mode === "ubah" && sesiUbah ? (laci.gagal ? { ...sesiUbah.form, bobot: { ...sesiUbah.form.bobot, semua: "30%" } } : sesiUbah.form) : FORM_SESI_BARU}
          baru={laci.mode === "baru"}
          keterangan={
            laci.mode === "baru" ? "Tersimpan sebagai draf sampai panitia membukanya."
            : laci.id === "karaoke-battle" ? (laci.bagian === "pemilih" ? "Karaoke Battle · bagian pemilih dan hasil" : "Karaoke Battle · dipakai layar Karaoke di halaman 21")
            : `${sesiUbah?.judul ?? ""} · ${STATUS[sesiUbah?.statusAdmin ?? "draf"].label}`
          }
          keBagianPemilih={laci.mode === "ubah" && laci.bagian === "pemilih"}
          periksaAwal={laci.mode === "ubah" && Boolean(laci.gagal)}
          onTutup={() => setLaci(null)}
          onSimpan={simpan}
        />
      ) : null}

      <Dialog
        terbuka={Boolean(sesiHapus)}
        onTutup={() => setHapus(null)}
        judul="Hapus sesi vote?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setHapus(null)}>Batal</Tombol>
            <Tombol varian="danger" onClick={() => { setSesi((d) => d.filter((x) => x.id !== hapus)); setHapus(null); tampilkanTos("Sesi vote dihapus"); }}>
              Hapus sesi
            </Tombol>
          </>
        }
      >
        {sesiHapus
          ? sesiHapus.statusAdmin === "draf"
            ? `${sesiHapus.judul} masih draf dan belum punya suara. Sesi ini keluar dari daftar dan tidak bisa dikembalikan.`
            : `${sesiHapus.judul} keluar dari daftar beserta suara yang sudah masuk. Sesi ini tidak bisa dikembalikan.`
          : null}
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}

/** Laci Sesi vote baru (110090) atau Ubah sesi vote (110458, 110825, gagal simpan 111808). */
function LaciVote({ awal, baru, keterangan, keBagianPemilih, periksaAwal, onTutup, onSimpan }: {
  awal: FormVote; baru: boolean; keterangan: string; keBagianPemilih: boolean; periksaAwal: boolean; onTutup: () => void; onSimpan: (f: FormVote) => void;
}) {
  const [f, setF] = useState<FormVote>(awal);
  const [galatJudul, setGalatJudul] = useState("");
  const [memuat, setMemuat] = useState(false);
  const bagianPemilih = useRef<HTMLDivElement>(null);
  const ubah = <K extends keyof FormVote>(k: K, v: FormVote[K]) => setF((x) => ({ ...x, [k]: v }));

  const pemilihUrut = URUT_PEMILIH.filter((p) => f.pemilih.includes(p));
  const pakaiBobot = pemilihUrut.length > 1;
  const jumlahBobot = pemilihUrut.reduce((n, p) => n + angkaBobot(f.bobot[p]), 0);
  const bobotSalah = pakaiBobot && jumlahBobot !== 100;
  const [tampilGalat, setTampilGalat] = useState(periksaAwal);
  const galatBobot = tampilGalat && bobotSalah;
  const pemilihTerakhir = pemilihUrut[pemilihUrut.length - 1];

  useEffect(() => {
    if (keBagianPemilih) bagianPemilih.current?.scrollIntoView?.({ block: "start" });
  }, [keBagianPemilih]);

  const periksa = () => {
    bagianPemilih.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    bagianPemilih.current?.querySelector<HTMLInputElement>("[aria-invalid='true']")?.focus();
  };

  const simpan = async () => {
    if (!f.judul.trim()) { setGalatJudul("Tulis judul sesi"); return; }
    if (bobotSalah) { setTampilGalat(true); periksa(); return; }
    setMemuat(true);
    await simpanTiruan();
    setMemuat(false);
    onSimpan({ ...f, judul: f.judul.trim() });
  };

  const togglePemilih = (p: IdPemilih, v: boolean) =>
    ubah("pemilih", v ? [...f.pemilih, p] : f.pemilih.filter((x) => x !== p));

  const tambahOrang = () => {
    const calon = PESERTA.find((o) => !f.daftarOrang.includes(o.id));
    if (calon) ubah("daftarOrang", [...f.daftarOrang, calon.id]);
  };

  return (
    <Laci
      terbuka
      onTutup={onTutup}
      judul={baru ? "Sesi vote baru" : "Ubah sesi vote"}
      keterangan={keterangan}
      kaki={
        <>
          <Tombol varian="secondary" onClick={onTutup}>Batal</Tombol>
          <Tombol memuat={memuat} onClick={simpan}>{baru ? "Simpan draf" : "Simpan perubahan"}</Tombol>
        </>
      }
    >
      {galatBobot ? (
        <BannerLokal jenis="galat" aksi="Periksa" onAksi={periksa}>
          Perubahan belum tersimpan. Jumlah bobot pemilih {jumlahBobot}%, harus 100%.
        </BannerLokal>
      ) : null}
      <Input label="Judul" value={f.judul} galat={galatJudul || undefined} onChange={(e) => { ubah("judul", e.target.value); setGalatJudul(""); }} />
      <Input label="Tujuan" value={f.tujuan} onChange={(e) => ubah("tujuan", e.target.value)} />

      <ChipPilihan<JenisPilihan>
        label="Jenis pilihan"
        pilihan={[{ nilai: "kelompok", label: "Kelompok" }, { nilai: "orang", label: "Orang" }, { nilai: "bebas", label: "Pilihan bebas (teks atau foto)" }]}
        nilai={f.jenis}
        onPilih={(v) => ubah("jenis", v)}
      />
      {f.jenis === "orang" ? (
        <div className={s.daftarOrang} role="group" aria-label="Daftar pilihan">
          <p className={s.label}>Daftar pilihan · {f.daftarOrang.length} orang</p>
          <div className={s.chipBaris}>
            {f.daftarOrang.map((id) => (
              <button
                key={id}
                type="button"
                className={gabung(s.chip, s.chipAktif)}
                aria-label={`Hapus ${cariOrang(id).panggilan} dari daftar`}
                onClick={() => ubah("daftarOrang", f.daftarOrang.filter((x) => x !== id))}
              >
                {cariOrang(id).panggilan}
              </button>
            ))}
            <button type="button" className={s.chip} onClick={tambahOrang}>Tambah orang</button>
          </div>
        </div>
      ) : f.jenis === "kelompok" ? (
        <p className={s.catatan}>Daftar pilihan: 6 kelompok. Urutan tampil diatur di tab Karaoke Battle.</p>
      ) : null}

      <ChipPilihan<CaraMenilai>
        label="Cara menilai"
        pilihan={(["pilih-satu", "skala-1-5", "slider"] as CaraMenilai[]).map((c) => ({ nilai: c, label: LABEL_CARA[c] }))}
        nilai={f.cara}
        onPilih={(v) => ubah("cara", v)}
      />
      {f.cara === "slider" ? (
        <div className={s.bagian}>
          <p className={s.label}>Kriteria · {f.kriteria.length}</p>
          <DaftarSunting item={f.kriteria} onUbah={(k) => ubah("kriteria", k)} labelTambah="Tambah kriteria" labelItem="kriteria" kanan="0 sampai 100" bingkai tebal />
        </div>
      ) : null}
      {f.jenis === "kelompok" ? (
        <BarisSaklar judul="Larangan menilai kelompok sendiri" keterangan="Anggota kelompok yang tampil tidak menilai penampilannya.">
          <Switch nyala={f.larangan} onUbah={(v) => ubah("larangan", v)} label="Larangan menilai kelompok sendiri" />
        </BarisSaklar>
      ) : null}

      <div ref={bagianPemilih} className={s.bagian}>
        {baru ? (
          <ChipPilihan<IdPemilih>
            label="Siapa memilih"
            pilihan={(["semua", "bod", "panitia"] as IdPemilih[]).map((p) => ({ nilai: p, label: LABEL_PEMILIH[p] }))}
            nilai={f.pemilih[0] ?? "semua"}
            onPilih={(v) => ubah("pemilih", [v])}
          />
        ) : (
          <div className={s.bagian} role="group" aria-label="Siapa memilih dan bobotnya">
            <p className={s.label}>Siapa memilih dan bobotnya</p>
            {URUT_PEMILIH.map((p) => {
              const aktif = f.pemilih.includes(p);
              const salah = galatBobot && p === pemilihTerakhir;
              return (
                <div key={p} className={s.barisPemilih}>
                  <CentangBulat label={LABEL_PEMILIH[p]} dipilih={aktif} onUbah={(v) => togglePemilih(p, v)} />
                  {aktif && pakaiBobot ? (
                    <Input
                      label={`Bobot ${LABEL_PEMILIH[p]}`}
                      value={f.bobot[p]}
                      galat={salah ? `Jumlah bobot ${jumlahBobot}%. Ubah supaya 100%.` : undefined}
                      aria-invalid={salah || undefined}
                      onChange={(e) => ubah("bobot", { ...f.bobot, [p]: e.target.value })}
                    />
                  ) : null}
                </div>
              );
            })}
            <p className={s.catatanKecil}>Jumlah bobot harus 100%. Tiap kelompok pemilih dihitung rata-rata terpangkas dulu, lalu diberi bobot.</p>
          </div>
        )}
        {baru ? (
          <BarisSaklar judul="Larangan memilih diri sendiri" keterangan="Nama pemilih tidak muncul di daftar pilihannya.">
            <Switch nyala={f.larangan} onUbah={(v) => ubah("larangan", v)} label="Larangan memilih diri sendiri" />
          </BarisSaklar>
        ) : null}
      </div>

      {baru ? (
        <Input label="Durasi" value={f.durasi} onChange={(e) => ubah("durasi", e.target.value)} />
      ) : (
        <>
          <div className={s.bagian}>
            <p className={s.label}>Jendela waktu</p>
            <p className={s.catatan}>Dibuka manual oleh panitia dari HP.</p>
          </div>
          <Input label="Durasi tiap jendela" value={f.durasi} onChange={(e) => ubah("durasi", e.target.value)} />
          <BarisSaklar judul="Tampilkan jumlah suara masuk ke peserta" keterangan="Contoh: 38 dari 60 sudah memilih. Nilai tidak pernah tampil.">
            <Switch nyala={f.tampilkanJumlah} onUbah={(v) => ubah("tampilkanJumlah", v)} label="Tampilkan jumlah suara masuk ke peserta" />
          </BarisSaklar>
          <ChipPilihan<"mc" | "langsung">
            label="Hasil dibuka"
            pilihan={[{ nilai: "mc", label: "MC di layar besar" }, { nilai: "langsung", label: "Langsung sesudah ditutup" }]}
            nilai={f.hasil}
            onPilih={(v) => ubah("hasil", v)}
          />
        </>
      )}

      <BarisSaklar
        judul="Masuk klasemen WAM"
        keterangan={f.masukKlasemen && !baru ? "Poin = nilai akhir × 10, ditambah bonus peringkat." : "Hanya diumumkan MC, tanpa poin"}
      >
        <Switch nyala={f.masukKlasemen} onUbah={(v) => ubah("masukKlasemen", v)} label="Masuk klasemen WAM" />
      </BarisSaklar>
      {f.masukKlasemen && !baru ? (
        <div className={s.tigaKolom}>
          {(["Juara 1", "Juara 2", "Juara 3"] as const).map((j, i) => (
            <Input
              key={j}
              label={j}
              inputMode="numeric"
              value={f.juara[i]}
              onChange={(e) => { const juara = [...f.juara] as FormVote["juara"]; juara[i] = e.target.value; ubah("juara", juara); }}
            />
          ))}
        </div>
      ) : null}
    </Laci>
  );
}
