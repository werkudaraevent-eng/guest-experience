import { memo } from "react";

/*
 * Gambar dasar Peta sekitar hotel (pengganti RECT "Peta/Dasar" 390 x 390 di desain 2702).
 * Bukan peta tile: daratan, taman, air, jalan, dan bangunan digambar sendiri dari token --w-peta-*,
 * tanpa jaringan. Koordinat dunia: pin Hotel di (0, 0), kotak peta -195..195, 1 km = 59.
 */

const SISI = 195;

/** Bangunan: kotak kecil tersebar, posisi tetap (pembangkit angka berbenih) supaya gambar sama tiap render. */
function buatBangunan(): { x: number; y: number; w: number; h: number }[] {
  let benih = 20270105;
  const acak = () => {
    benih = (benih * 1103515245 + 12345) % 2147483648;
    return benih / 2147483648;
  };
  const hasil: { x: number; y: number; w: number; h: number }[] = [];
  while (hasil.length < 170) {
    const x = acak() * 380 - 190;
    const y = acak() * 380 - 190;
    const diTaman = (x < -105 && y > -70) || (x < -150 && y < -120) || (x > 95 && x < 150 && y > 120 && y < 160);
    if (diTaman) continue;
    hasil.push({ x, y, w: 3 + acak() * 6, h: 3 + acak() * 5 });
  }
  return hasil;
}
const BANGUNAN = buatBangunan();

const JALAN_UTAMA = [
  "M-22,-195 L-8,-125 L8,-62 L4,0 L-10,62 L-30,132 L-46,195",
  "M-195,44 L-104,22 L0,6 L98,-12 L195,-34",
  "M42,-195 L60,-104 L90,-24 L128,78 L162,195",
  "M-130,-158 L-44,-112 L58,-130 L150,-92 L195,-84",
];
const JALAN_KECIL = [
  "M-104,22 L-118,-40 L-130,-158",
  "M8,-62 L60,-58 L90,-24",
  "M4,0 L60,30 L128,78",
  "M-10,62 L50,70 L100,110 L130,150",
  "M-30,132 L30,150 L90,160",
  "M-44,-112 L-60,-40 L-70,10",
  "M58,-130 L110,-150 L160,-176",
  "M150,-92 L170,-20 L195,10",
  "M-8,-125 L-90,-150 L-160,-190",
  "M98,-12 L140,-40 L190,-60",
  "M-60,-40 L-20,-30 L8,-62",
  "M60,30 L40,90 L50,70",
  "M128,78 L170,60 L195,70",
  "M-70,10 L-30,30 L-10,62",
];

function PetaDasarIsi() {
  return (
    <g aria-hidden>
      <rect x={-SISI} y={-SISI} width={SISI * 2} height={SISI * 2} fill="var(--w-peta-daratan)" />
      <path d="M-195,-62 C-150,-74 -122,-22 -112,30 C-100,84 -64,112 -74,195 L-195,195 Z" fill="var(--w-peta-taman)" />
      <path d="M-195,-195 L-150,-195 C-140,-160 -168,-132 -195,-122 Z" fill="var(--w-peta-taman)" />
      <ellipse cx={122} cy={140} rx={30} ry={18} fill="var(--w-peta-taman)" />
      <ellipse cx={-36} cy={-170} rx={18} ry={10} fill="var(--w-peta-taman)" />
      <ellipse cx={150} cy={-150} rx={14} ry={8} fill="var(--w-peta-air)" />
      <path d="M195,-30 C140,-18 112,12 80,42 S20,74 -12,62 S-60,70 -96,96" fill="none" stroke="var(--w-peta-air)" strokeWidth={3} strokeLinecap="round" />
      <path d="M-40,195 C-30,150 -52,122 -30,90 S-12,66 -12,62" fill="none" stroke="var(--w-peta-air)" strokeWidth={2} strokeLinecap="round" />
      {BANGUNAN.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={0.6} fill="var(--w-peta-bangunan)" />
      ))}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {JALAN_KECIL.map((d) => <path key={d} d={d} stroke="var(--w-peta-tepi-jalan)" strokeWidth={2.6} />)}
        {JALAN_UTAMA.map((d) => <path key={d} d={d} stroke="var(--w-peta-tepi-jalan)" strokeWidth={5} />)}
        {JALAN_KECIL.map((d) => <path key={`i${d}`} d={d} stroke="var(--w-peta-jalan)" strokeWidth={1.6} />)}
        {JALAN_UTAMA.map((d) => <path key={`i${d}`} d={d} stroke="var(--w-peta-jalan)" strokeWidth={3.4} />)}
      </g>
    </g>
  );
}

/** Lapisan dasar peta di koordinat dunia. Dibungkus `<g transform>` oleh layar. */
export const PetaDasar = memo(PetaDasarIsi);

/**
 * Lapisan skala awal (desain 2705 sampai 2708): selubung putih 72% di luar lingkaran 3 km,
 * cincin 1 km dan 2 km (text-1 40%), cincin 3 km (text-1, 1,5).
 */
export function PetaCincin({ skala }: { skala: number }) {
  const r3 = 177.5;
  return (
    <g aria-hidden>
      <path
        d={`M${-SISI},${-SISI} H${SISI} V${SISI} H${-SISI} Z M0,${-r3} A${r3},${r3} 0 1,0 0.01,${-r3} Z`}
        fill="var(--w-surface)"
        fillOpacity={0.72}
        fillRule="evenodd"
      />
      {[59, 118].map((r) => (
        <circle key={r} r={r} fill="none" stroke="var(--w-text-1)" strokeOpacity={0.4} strokeWidth={1 / skala} strokeDasharray={`${4 / skala} ${4 / skala}`} />
      ))}
      <circle r={r3} fill="none" stroke="var(--w-text-1)" strokeWidth={1.5 / skala} />
    </g>
  );
}
