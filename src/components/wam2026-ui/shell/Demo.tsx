"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DAFTAR_KEADAAN, DAFTAR_PERAN, KEADAAN_AWAL, hariDemo, jamDemo, nomorHari } from "../data/keadaan";
import type { HariAcara, KeadaanHari, NomorHari, Peran } from "../data/types";

/*
 * Keadaan demo: peran dan keadaan hari. Disimpan di sessionStorage supaya bertahan saat pindah layar,
 * dan bisa dipasang lewat URL (?peran=panitia&hari=hari-3), misalnya dari indeks.
 */

type NilaiDemo = {
  peran: Peran;
  keadaan: KeadaanHari;
  hari: HariAcara;
  nomorHari: NomorHari;
  jam: string;
  setPeran: (p: Peran) => void;
  setKeadaan: (k: KeadaanHari) => void;
};

const KUNCI = "wam2026-ui-demo";
const Konteks = createContext<NilaiDemo | null>(null);

const peranSah = (v: unknown): v is Peran => DAFTAR_PERAN.some((p) => p.id === v);
const keadaanSah = (v: unknown): v is KeadaanHari => DAFTAR_KEADAAN.some((k) => k.id === v);

export function PenyediaDemo({ children, peranAwal }: { children: ReactNode; peranAwal?: Peran }) {
  const [peran, setPeranState] = useState<Peran>(peranAwal ?? KEADAAN_AWAL.peran);
  const [keadaan, setKeadaanState] = useState<KeadaanHari>(KEADAAN_AWAL.keadaan);

  useEffect(() => {
    try {
      const simpan = JSON.parse(sessionStorage.getItem(KUNCI) ?? "{}") as { peran?: unknown; keadaan?: unknown };
      const url = new URLSearchParams(window.location.search);
      const p = url.get("peran") ?? simpan.peran;
      const k = url.get("hari") ?? simpan.keadaan;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- peran dan hari dari URL/sessionStorage baru terbaca sesudah mount (hidrasi)
      if (peranSah(p) && !peranAwal) setPeranState(p);
      if (keadaanSah(k)) setKeadaanState(k);
    } catch {
      /* sessionStorage tidak tersedia: pakai keadaan awal */
    }
  }, [peranAwal]);

  const simpan = useCallback((p: Peran, k: KeadaanHari) => {
    try { sessionStorage.setItem(KUNCI, JSON.stringify({ peran: p, keadaan: k })); } catch { /* abaikan */ }
  }, []);
  const setPeran = useCallback((p: Peran) => { setPeranState(p); simpan(p, keadaan); }, [keadaan, simpan]);
  const setKeadaan = useCallback((k: KeadaanHari) => { setKeadaanState(k); simpan(peran, k); }, [peran, simpan]);

  const nilai = useMemo<NilaiDemo>(
    () => ({ peran, keadaan, hari: hariDemo(keadaan), nomorHari: nomorHari(keadaan), jam: jamDemo(keadaan), setPeran, setKeadaan }),
    [peran, keadaan, setPeran, setKeadaan],
  );
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

/** Peran, keadaan hari, hari agenda, dan jam demo yang sedang dipilih. */
export function useDemo(): NilaiDemo {
  const n = useContext(Konteks);
  if (!n) throw new Error("useDemo harus dipakai di dalam PenyediaDemo (shell wam2026-ui).");
  return n;
}
