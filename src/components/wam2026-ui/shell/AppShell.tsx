"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { pakaiShellPonsel } from "../data/keadaan";
import { SEMUA_LAYAR_APP, cariEntri } from "../layar";
import { DASAR_APP, jalurKanonis } from "../layar/rute";
import { Tema } from "../theme/Tema";
import type { Peran } from "../data/types";
import { BilahStatus, TabBar, type IdTab } from "../ui/shell";
import { PenyediaToast } from "../ui/Toast";
import { PenyediaDemo, useDemo } from "./Demo";
import { PanelDemo } from "./PanelDemo";
import s from "./shell.module.css";

export { DASAR_APP };

/**
 * Segmen rute sesudah dasar, mis. "/wam2026/agenda/x" jadi ["agenda", "x"]. Pathname boleh memakai alamat folder
 * ("/dev-preview/wam2026-ui/app/agenda/x"): disamakan dulu dengan `jalurKanonis`, karena usePathname mengikuti alamat di browser.
 */
export function segmenDari(pathname: string | null, dasar: string): string[] {
  const jalur = jalurKanonis(pathname);
  if (jalur !== dasar && !jalur.startsWith(`${dasar}/`)) return [];
  return jalur.slice(dasar.length).split("/").filter(Boolean);
}

/**
 * Rute tab bar khusus peran. Dipakai hanya bila registri memang punya layar untuk peran itu di rute tersebut;
 * selain itu tab membuka rute bawaan (layar peserta).
 */
const TAB_PERAN: Partial<Record<Peran, Partial<Record<IdTab, string>>>> = {
  intern: { agenda: "intern/agenda", saya: "intern/saya" },
};

export function tujuanTab(peran: Peran): Partial<Record<IdTab, string>> {
  const hasil: Partial<Record<IdTab, string>> = {};
  for (const [tab, pola] of Object.entries(TAB_PERAN[peran] ?? {}) as [IdTab, string][]) {
    if (SEMUA_LAYAR_APP.some((e) => e.pola === pola && e.peran?.includes(peran))) hasil[tab] = pola;
  }
  return hasil;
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
        {tab !== null || !hasil ? <TabBar aktif={tab} dasar={DASAR_APP} tujuan={tujuanTab(peran)} /> : null}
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
