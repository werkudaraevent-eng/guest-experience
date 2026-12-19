"use client";

import { usePathname } from "next/navigation";
import { SEMUA_LAYAR_APP, cariEntri } from "../layar";
import { KeadaanKosong, TombolTautan } from "../ui/dasar";
import { DAFTAR_LAYAR, DASAR_APP } from "../layar/rute";
import { segmenDari } from "./AppShell";
import { useDemo } from "./Demo";

/** Isi `main`: layar dari registri yang cocok dengan rute dan peran demo. */
export function LayarApp() {
  const pathname = usePathname();
  const { peran } = useDemo();
  const hasil = cariEntri(SEMUA_LAYAR_APP, segmenDari(pathname, DASAR_APP), peran);
  if (!hasil) {
    return (
      <KeadaanKosong
        ikon="hourglass-medium"
        judul="Layar ini belum dibuat"
        isi="Agen layar sedang menyusunnya dari desain FigCraft. Pilih layar lain dari daftar."
        aksi={<TombolTautan href={DAFTAR_LAYAR} varian="secondary">Daftar layar</TombolTautan>}
      />
    );
  }
  const Komponen = hasil.entri.komponen;
  return <Komponen param={hasil.param} />;
}
