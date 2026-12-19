"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { BINGKAI, cariOrang, SEMUA_ORANG, type Bingkai } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, Switch, Tombol } from "../../../ui";
import u from "../../../ui/ui.module.css";
import s from "./unggah.module.css";

/** true bila pengguna meminta gerak dikurangi; gerak lewat JavaScript langsung dilewati. */
export function kurangiGerak(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Jalankan `lanjut` sesudah `ms`, atau segera bila gerak dikurangi. */
export function sesudah(ms: number, lanjut: () => void): number | undefined {
  if (kurangiGerak() || ms <= 0) {
    lanjut();
    return undefined;
  }
  return window.setTimeout(lanjut, ms);
}

/** Ikon galeri dicoret (images + garis), seperti komponen "images-slash" di desain. */
function IkonGaleri({ nyala }: { nyala: boolean }) {
  if (nyala) return <Ikon nama="check-circle" className={s.centang} />;
  return <Ikon nama="images-slash" />;
}

/**
 * Pill Galeri HP 44 (m03, m07): Mati = surface + ikon dicoret, Aktif = success-container + centang.
 * Gerak k4: centang scale 0 ke 1 (220 ms, pegas), warna isi berganti lewat dua lapis yang dipudar silang.
 */
export function PillGaleri({ nyala, onKetuk, disabled }: { nyala: boolean; onKetuk: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={s.pillGaleri} aria-pressed={nyala} onClick={onKetuk} disabled={disabled} aria-label={disabled ? "Galeri HP, tidak tersedia di HP ini" : "Galeri HP"}>
      <IkonGaleri nyala={nyala} />
      <span>Galeri HP</span>
    </button>
  );
}

/** Pill status kecil Galeri HP di editor (halaman 14): 32 tinggi, area ketuk 44. */
export function StatusGaleri({ nyala, onKetuk }: { nyala: boolean; onKetuk: () => void }) {
  return (
    <button type="button" className={s.statusGaleri} aria-pressed={nyala} onClick={onKetuk} aria-label="Galeri HP">
      Galeri HP
    </button>
  );
}

/** Lembar bawah dengan judul 18 dan tombol tutup (m08, m09, Tag orang). Memakai gaya sheet fondasi. */
export function LembarBawah({ terbuka, onTutup, judul, children, aksi }: { terbuka: boolean; onTutup: () => void; judul: string; children?: ReactNode; aksi?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka, onTutup]);
  if (!terbuka) return null;
  return (
    <div className={u.scrim} onClick={onTutup}>
      <div ref={ref} className={u.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={u.pegangan} aria-hidden><span /></div>
        <div className={s.sheetKepala}>
          <h2 id={idJudul}>{judul}</h2>
          <button type="button" className={s.tombolBulat} aria-label="Tutup" onClick={onTutup}><Ikon nama="x" /></button>
        </div>
        {children}
        {aksi ? <div className={u.sheetAksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}

/** Pilihan bingkai versi halaman 13 (m07): thumb 64 x 72, terpilih bergaris primary 3. */
export function PilihanBingkai13({ nilai, onPilih }: { nilai: Bingkai; onPilih: (b: Bingkai) => void }) {
  return (
    <div className={s.bingkai13} role="group" aria-label="Tanda foto">
      {BINGKAI.map((b) => (
        <button key={b.id} type="button" aria-pressed={nilai === b.id} onClick={() => onPilih(b.id)}>
          <span className={s.thumb13} aria-hidden />
          <span className={s.labelBingkai13}>{b.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Pilihan bingkai versi halaman 14 (editor): sorot 56 primary-container, contoh 48, label 14. */
export function PilihanBingkai14({ nilai, onPilih }: { nilai: Bingkai; onPilih: (b: Bingkai) => void }) {
  return (
    <div className={s.bingkai14} role="group" aria-label="Tanda foto">
      {BINGKAI.map((b) => (
        <button key={b.id} type="button" aria-pressed={nilai === b.id} onClick={() => onPilih(b.id)}>
          <span className={s.sorot} aria-hidden><span /></span>
          <span className={s.labelBingkai14}>{b.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Isian keterangan 44 dengan ikon pensil (m07, m07b, editor). */
export function IsianKeterangan({ nilai, onUbah }: { nilai: string; onUbah: (v: string) => void }) {
  return (
    <label className={s.isian}>
      <Ikon nama="pencil-simple" ukuran={20} />
      <input value={nilai} onChange={(e) => onUbah(e.target.value)} placeholder="Tulis keterangan (opsional)" aria-label="Keterangan" />
    </label>
  );
}

/** Chip Tag orang dan Tandai lokasi (m07, editor). */
export function AksiFoto({ jumlahTag, onTag, lokasi, onLokasi }: { jumlahTag: number; onTag: () => void; lokasi: boolean; onLokasi: () => void }) {
  return (
    <div className={s.aksi}>
      <button type="button" className={s.chipAksi} data-ada={jumlahTag > 0} onClick={onTag} aria-haspopup="dialog">
        <Ikon nama="tag" />
        {jumlahTag > 0 ? `${jumlahTag} orang ditandai` : "Tag orang"}
      </button>
      <button type="button" className={s.chipAksi} aria-pressed={lokasi} onClick={onLokasi}>
        <Ikon nama="map-pin" />
        Tandai lokasi
      </button>
    </div>
  );
}

/* ---------- Tag orang (45114) ---------- */

const DAFTAR_ATAS = ["surya", "rani", "bagas"];

function infoOrang(id: string) {
  const o = cariOrang(id);
  return { id, nama: o.panggilan, inisial: o.inisial, ket: o.departemen ?? o.posisi ?? "", bod: o.peranLain.includes("bod") };
}

/**
 * Lembar Tag orang: ringkasan jumlah, cari nama atau departemen, chip orang yang dipilih (ketuk untuk melepas),
 * daftar Semua orang dengan centang, saklar Tanya setiap foto, tombol Selesai.
 */
export function LembarTag({ terbuka, onTutup, dipilihAwal, onSelesai }: { terbuka: boolean; onTutup: () => void; dipilihAwal: string[]; onSelesai: (dipilih: string[]) => void }) {
  const [dipilih, setDipilih] = useState<string[]>(dipilihAwal);
  const [cari, setCari] = useState("");
  const [tanya, setTanya] = useState(true);
  // Isi ulang saat laci dibuka atau sumbernya berganti: disesuaikan saat render, bukan di efek.
  const [lalu, setLalu] = useState({ terbuka: false, dipilihAwal });
  if (lalu.terbuka !== terbuka || lalu.dipilihAwal !== dipilihAwal) {
    setLalu({ terbuka, dipilihAwal });
    if (terbuka) setDipilih(dipilihAwal);
  }

  const daftar = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return DAFTAR_ATAS.map(infoOrang);
    return SEMUA_ORANG.map((o) => infoOrang(o.id))
      .filter((o) => o.nama.toLowerCase().includes(q) || o.ket.toLowerCase().includes(q))
      .slice(0, 8);
  }, [cari]);

  const ubah = (id: string) => setDipilih((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

  return (
    <LembarBawah
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Tag orang"
      aksi={<Tombol penuh onClick={() => onSelesai(dipilih)}>Selesai</Tombol>}
    >
      <div className={s.ringkas}>
        <span className={s.chipStatus} aria-live="polite">{dipilih.length} dipilih</span>
        <p className={`${teks.bodyS} ${s.redup}`}>Orang yang kamu tandai mendapat pemberitahuan.</p>
      </div>
      <label className={s.cari}>
        <Ikon nama="magnifying-glass" />
        <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau departemen" aria-label="Cari nama atau departemen" />
      </label>
      {dipilih.length > 0 ? (
        <>
          <p className={`${teks.kicker} ${s.caption}`}>Orang yang dipilih</p>
          <div className={s.dipilih}>
            {dipilih.map((id) => (
              <button key={id} type="button" className={`${s.chipStatus} ${s.chipDipilih}`} onClick={() => ubah(id)} aria-label={`Lepas tag ${cariOrang(id).panggilan}`}>
                {cariOrang(id).panggilan}
              </button>
            ))}
          </div>
        </>
      ) : null}
      <p className={`${teks.kicker} ${s.caption}`}>Semua orang</p>
      {daftar.length ? (
        <ul className={s.daftar}>
          {daftar.map((o) => {
            const ada = dipilih.includes(o.id);
            return (
              <li key={o.id}>
                <button type="button" className={s.baris} aria-pressed={ada} onClick={() => ubah(o.id)}>
                  <span className={s.avatar40} aria-hidden>{o.inisial}</span>
                  <span className={s.barisTeks}>
                    <span className={teks.title}>{o.nama}</span>
                    {o.ket ? <span className={`${teks.bodyS} ${s.redup}`}>{o.ket}</span> : null}
                  </span>
                  {o.bod ? <span className={s.chipBod}>BOD</span> : null}
                  {ada ? <Ikon nama="check-circle" className={s.pilihAda} /> : <span className={s.pilihKosong} aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={s.kosongCari} role="status">Tidak ada nama atau departemen yang cocok.</p>
      )}
      <div className={`${s.kartuSaklar} ${s.kartuSaklarIkon}`}>
        <Ikon nama="sliders-horizontal" />
        <div>
          <span className={teks.title}>Tanya setiap foto</span>
          <span className={`${teks.bodyS} ${s.redup}`}>Nyala: daftar ini terbuka sendiri setiap ada foto.</span>
        </div>
        <Switch nyala={tanya} onUbah={setTanya} label="Tanya setiap foto" />
      </div>
    </LembarBawah>
  );
}
