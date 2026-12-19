"use client";

import { useDemo } from "../../../shell/Demo";
import type { KeadaanHari } from "../../../data/types";
import { AwardNightPeserta } from "./AwardNightPeserta";
import { KlasemenLengkap } from "./KlasemenLengkap";
import { KlasemenTerkunci } from "./KlasemenTerkunci";
import { RaporKelompokku } from "./RaporKelompokku";
import { Undangan } from "../undangan/Undangan";

/** Award Night mulai Hari 3 pukul 18.00; jam demo Hari 3 (10.45) masih sebelum itu. */
export function klasemenTerbuka(keadaan: KeadaanHari): boolean {
  return keadaan === "hari-4" || keadaan === "sesudah";
}

/** `saya/klasemen`: terkunci (79112) sebelum Award Night, klasemen lengkap (79496) sesudahnya. */
export function Klasemen() {
  const { keadaan } = useDemo();
  return klasemenTerbuka(keadaan) ? <KlasemenLengkap /> : <KlasemenTerkunci />;
}

export const LayarTerkunci = () => <KlasemenTerkunci />;
/**
 * `saya/award-night` (79229): hasil hanya tampil bila keadaan demo sudah Award Night atau sesudahnya.
 * Demo tidak punya keadaan Hari 3 malam, jadi hasil tampil mulai Hari 4; sebelum itu peserta melihat undangan (1905).
 */
export function LayarAwardNight() {
  const { keadaan } = useDemo();
  return klasemenTerbuka(keadaan) ? <AwardNightPeserta dibuka={2} /> : <Undangan />;
}
export const LayarRapor = () => <RaporKelompokku />;
export const LayarLengkap = () => <KlasemenLengkap />;
