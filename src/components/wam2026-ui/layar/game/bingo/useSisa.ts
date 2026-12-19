"use client";

import { useEffect, useState } from "react";
import { keDetik, keHms } from "./logika";

/**
 * Hitung mundur sisa waktu game, mulai dari angka yang tertulis di frame desain.
 * Berhenti di 00:00:00. Mengembalikan teks "00:41:00".
 */
export function useSisa(awal: string): string {
  const [detik, setDetik] = useState(() => keDetik(awal));
  useEffect(() => {
    setDetik(keDetik(awal));
    const id = window.setInterval(() => setDetik((d) => (d > 0 ? d - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [awal]);
  return keHms(detik);
}
