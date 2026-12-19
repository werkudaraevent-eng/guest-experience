"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { MENU_SAMPING_ADMIN } from "../data/peran";
import { SEMUA_LAYAR_ADMIN, cariEntri } from "../layar";
import { DAFTAR_LAYAR, DASAR_ADMIN_RUTE } from "../layar/rute";
import { Tema, teks } from "../theme/Tema";
import { Ikon } from "../ui/Ikon";
import { KeadaanKosong, TombolTautan } from "../ui/dasar";
import { PenyediaToast } from "../ui/Toast";
import { segmenDari } from "./AppShell";
import { PenyediaDemo } from "./Demo";
import { PanelDemo } from "./PanelDemo";
import s from "./shell.module.css";

export const DASAR_ADMIN = DASAR_ADMIN_RUTE;

/** Slug menu admin dari label desain: "Peta sekitar hotel" jadi "peta-sekitar-hotel". */
export const slugMenu = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

type ItemMenu = { grup: string; label: string; pola: string };

/** Menu samping: urutan desain (Admin/Menu samping 19701), lalu menu tambahan dari registri admin. */
export function menuAdmin(): { grup: string; item: ItemMenu[] }[] {
  const grup: { grup: string; item: ItemMenu[] }[] = MENU_SAMPING_ADMIN.map((g) => ({
    grup: g.grup as string,
    item: g.menu.map((label: string) => {
      const e = SEMUA_LAYAR_ADMIN.find((x) => x.menu?.label === label);
      return { grup: g.grup, label, pola: e ? e.pola : slugMenu(label) };
    }),
  }));
  for (const e of SEMUA_LAYAR_ADMIN) {
    if (!e.menu || grup.some((g) => g.item.some((i) => i.label === e.menu!.label))) continue;
    const g = grup.find((x) => x.grup === e.menu!.grup) ?? (grup.push({ grup: e.menu.grup, item: [] }), grup[grup.length - 1]);
    g.item.push({ grup: e.menu.grup, label: e.menu.label, pola: e.pola });
  }
  return grup;
}

/** Shell admin desktop: menu samping 208 (merek, grup, item 40), isi di kanan. Di layar sempit menu jadi panel bertombol. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [buka, setBuka] = useState(false);
  const segmen = segmenDari(pathname, DASAR_ADMIN);
  // Menu menyala menurut segmen pertama path: subrute (isi-acara/kamar, modul-acara/wahana) ikut menyalakan menunya.
  const awal = segmen[0] ?? "ringkasan";
  return (
    <Tema className={s.adminHalaman}>
      <PenyediaDemo peranAwal="admin">
        <PenyediaToast posisi="layar">
          <button type="button" className={s.adminPemicu} aria-expanded={buka} aria-controls="menu-admin" onClick={() => setBuka((b) => !b)}>
            <Ikon nama={buka ? "x" : "dots-six-vertical"} ukuran={20} />
            Menu
          </button>
          <nav id="menu-admin" className={s.adminMenu} data-buka={buka} aria-label="Menu admin">
            <div className={s.adminMerek}>
              <span className={teks.heading2}>WAM 2026</span>
              <span className={teks.bodyS}>Admin acara</span>
            </div>
            {menuAdmin().map((g) => (
              <div key={g.grup} className={s.adminGrup}>
                <span className={s.adminGrupLabel}>{g.grup}</span>
                {g.item.map((i) => (
                  <Link key={i.label} href={`${DASAR_ADMIN}/${i.pola}`} className={s.adminItem} aria-current={awal === i.pola.split("/")[0] ? "page" : undefined} onClick={() => setBuka(false)}>
                    {i.label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <main className={s.adminIsi} id="isi">{children}</main>
          <PanelDemo tanpaPeran />
        </PenyediaToast>
      </PenyediaDemo>
    </Tema>
  );
}

/** Isi admin dari registri. Menu tanpa layar menampilkan keadaan "belum dibuat". */
export function LayarAdmin() {
  const pathname = usePathname();
  const segmen = segmenDari(pathname, DASAR_ADMIN);
  const hasil = cariEntri(SEMUA_LAYAR_ADMIN, segmen.length ? segmen : ["ringkasan"]);
  if (!hasil) {
    return (
      <KeadaanKosong
        ikon="hourglass-medium"
        judul="Layar ini belum dibuat"
        isi="Agen admin sedang menyusunnya dari desain FigCraft halaman 34 dan 34b."
        aksi={<TombolTautan href={DAFTAR_LAYAR} varian="secondary">Daftar layar</TombolTautan>}
      />
    );
  }
  const Komponen = hasil.entri.komponen;
  return <Komponen param={hasil.param} />;
}

/** Kerangka halaman admin: remah roti, judul, keterangan, lalu isi. Contoh: frame 59668. */
export function HalamanAdmin({ remah, judul, keterangan, children }: { remah: string[]; judul: string; keterangan?: string; children?: ReactNode }) {
  return (
    <div className={s.adminHalamanIsi}>
      <p className={s.adminRemah}>{remah.join(" / ")}</p>
      <h1 className={teks.heading1}>{judul}</h1>
      {keterangan ? <p className={s.adminKeterangan}>{keterangan}</p> : null}
      {children}
    </div>
  );
}
