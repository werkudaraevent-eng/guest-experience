/*
 * Geometri dan gerak Peta sekitar hotel: skala layar, geser satu jari, cubit dua jari, roda mouse.
 * Fungsi murni supaya bisa diuji tanpa layar. Koordinat dunia: Hotel di (0, 0), kotak -195..195.
 */

export type Ukuran = { w: number; h: number };
export type Fokus = { x: number; y: number; hotel: boolean };
export type Titik2 = { x: number; y: number };

/** Lebar desain 390: skala 1 berarti 1 px desain = 1 px layar pada lebar 390. */
export const LEBAR_DESAIN = 390;
export const ZOOM_MIN = 1;
export const ZOOM_MAKS = 4;
/** Batas pusat pandang, sama dengan tepi gambar dasar peta. */
export const BATAS_DUNIA = 195;

export const FOKUS_HOTEL: Fokus = { x: 0, y: 0, hotel: true };

export function batasZoom(z: number): number {
  return Math.min(ZOOM_MAKS, Math.max(ZOOM_MIN, z));
}

function batasDunia(v: number): number {
  return Math.min(BATAS_DUNIA, Math.max(-BATAS_DUNIA, v));
}

/** Skala dan geseran layar. Saat fokus Hotel (overview) Hotel ada di 42% tinggi area (desain 2702), selain itu di tengah. */
export function geometri(ukuran: Ukuran, zoom: number, fokus: Fokus) {
  const k = ukuran.w / LEBAR_DESAIN;
  const sk = zoom * k;
  const ax = ukuran.w / 2;
  const ay = ukuran.h * (fokus.hotel ? 0.42 : 0.5);
  return { k, sk, tx: ax - fokus.x * sk, ty: ay - fokus.y * sk };
}

/** Titik dunia yang ada di bawah posisi layar `p`. */
export function duniaDi(ukuran: Ukuran, zoom: number, fokus: Fokus, p: Titik2): Titik2 {
  const g = geometri(ukuran, zoom, fokus);
  return { x: (p.x - g.tx) / g.sk, y: (p.y - g.ty) / g.sk };
}

/** Fokus baru supaya titik dunia `dunia` tepat di bawah posisi layar `p` pada `zoom`. */
export function fokusAgar(ukuran: Ukuran, zoom: number, dunia: Titik2, p: Titik2): Fokus {
  const sk = zoom * (ukuran.w / LEBAR_DESAIN);
  return {
    x: batasDunia(dunia.x + (ukuran.w / 2 - p.x) / sk),
    y: batasDunia(dunia.y + (ukuran.h / 2 - p.y) / sk),
    hotel: false,
  };
}

/** Zoom di sekitar posisi layar `p` (roda mouse, cubit): titik di bawah jari atau kursor tetap di tempatnya. */
export function zoomDi(ukuran: Ukuran, zoom: number, fokus: Fokus, p: Titik2, zoomBaru: number): { zoom: number; fokus: Fokus } {
  const z = batasZoom(zoomBaru);
  if (z <= ZOOM_MIN) return { zoom: ZOOM_MIN, fokus: FOKUS_HOTEL };
  return { zoom: z, fokus: fokusAgar(ukuran, z, duniaDi(ukuran, zoom, fokus, p), p) };
}

export function jarak(a: Titik2, b: Titik2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function tengah(a: Titik2, b: Titik2): Titik2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
