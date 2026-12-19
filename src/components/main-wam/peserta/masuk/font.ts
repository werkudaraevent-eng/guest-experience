import { Montserrat } from "next/font/google";

/*
 * Display face of Splash and Masuk (FigCraft A Krem): Montserrat, served from this site by next/font.
 * masuk.module.css reads --lg-font-display. Tests do not import this file.
 */
export const barlow = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--lg-font-display", display: "swap" });
export const montserrat = barlow;
