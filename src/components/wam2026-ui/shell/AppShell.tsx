"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { pakaiShellPonsel } from "../data/keadaan";
import { SEMUA_LAYAR_APP, cariEntri } from "../layar";
import { DASAR_APP } from "../layar/rute";
import { Tema } from "../theme/Tema";
import { BilahStatus, TabBar } from "../ui/shell";
import { PenyediaToast } from "../ui/Toast";
import { PenyediaDemo, useDemo } from "./Demo";
import { PanelDemo } from "./PanelDemo";
import s from "./shell.module.css";

export { DASAR_APP };

/** Segmen rute sesudah /app, mis. "/dev-preview/wam2026-ui/app/agenda/x" jadi ["agenda", "x"]. */
export function segmenDari(pathname: string | null, dasar: string): string[] {
  const sisa = (pathname ?? "").startsWith(dasar) ? (pathname ?? "").slice(dasar.length) : "";
  return sisa.split("/").filter(Boolean);
}

function Bingkai({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { peran, jam } = useDemo();
  const hasil = cariEntri(SEMUA_LAYAR_APP, segmenDari(pathname, DASAR_APP), peran);
  const tab = hasil ? hasil.entri.tab : null;
  return (
    <div className={s.ponsel} data-peran={peran}>
      <BilahStatus jam={jam} className={s.hanyaBingkai} />
      <PenyediaToast>
        <main className={s.isi} id="isi">{children}</main>
        {tab !== null || !hasil ? <TabBar aktif={tab} dasar={DASAR_APP} /> : null}
      </PenyediaToast>
      {pakaiShellPonsel(peran) ? null : <p className={s.catatanPeran}>Admin memakai layar desktop. Buka Admin dari daftar layar.</p>}
    </div>
  );
}

/**
 * Shell aplikasi HP: bingkai ponsel 390 di tengah pada layar lebar, penuh di HP.
 * Tetap terpasang saat pindah layar; hanya isi `main` yang berganti.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Tema className={s.halaman}>
      <PenyediaDemo>
        <Bingkai>{children}</Bingkai>
        <PanelDemo />
      </PenyediaDemo>
    </Tema>
  );
}
