"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Ikon, type IconName } from "./Ikon";
import s from "./ui.module.css";

export type JenisToast = "sukses" | "galat" | "info";
type ItemToast = { id: number; jenis: JenisToast; pesan: string };
const IKON: Record<JenisToast, IconName> = { sukses: "check-circle", galat: "warning-circle", info: "info" };
const KELAS: Record<JenisToast, string> = { sukses: s.toastSukses, galat: s.toastGalat, info: s.toastInfo };

const KonteksToast = createContext<(pesan: string, jenis?: JenisToast) => void>(() => {});

/**
 * Penyedia toast. Sudah dipasang oleh shell app; layar cukup memanggil `useToast()`.
 * `posisi="layar"` (shell admin): wadah fixed di kanan bawah jendela, bukan absolut di dalam bingkai ponsel.
 */
export function PenyediaToast({ children, posisi = "bingkai" }: { children: ReactNode; posisi?: "bingkai" | "layar" }) {
  const [daftar, setDaftar] = useState<ItemToast[]>([]);
  const nomor = useRef(0);
  const tampil = useCallback((pesan: string, jenis: JenisToast = "sukses") => {
    const id = ++nomor.current;
    setDaftar((d) => [...d.slice(-1), { id, jenis, pesan }]);
    window.setTimeout(() => setDaftar((d) => d.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <KonteksToast.Provider value={tampil}>
      {children}
      <div className={posisi === "layar" ? `${s.toastWadah} ${s.toastWadahLayar}` : s.toastWadah} aria-live="polite">
        {daftar.map((t) => (
          <div key={t.id} className={`${s.toast} ${KELAS[t.jenis]}`} role={t.jenis === "galat" ? "alert" : "status"}>
            <Ikon nama={IKON[t.jenis]} className={s.bannerIkon} />
            <span>{t.pesan}</span>
          </div>
        ))}
      </div>
    </KonteksToast.Provider>
  );
}

/** `const toast = useToast(); toast("Foto terkirim")` */
export function useToast() {
  return useContext(KonteksToast);
}
