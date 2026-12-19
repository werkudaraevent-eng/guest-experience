import type { ReactNode } from "react";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import tema from "./tema.module.css";

/** Kelas gaya teks desain (Numeral, Display, Heading, Title, Body, Label, Kicker). */
export const teks = tema;

/** Pembungkus tema WAM 2026. Semua layar wam2026-ui berada di dalamnya. */
export function Tema({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className ? `${tema.tema} ${className}` : tema.tema}>{children}</div>;
}

/** Durasi gerak dalam ms, untuk animasi lewat JavaScript. */
export const GERAK = { cepat: 120, sedang: 220, lambat: 360, kilau: 1400 } as const;
