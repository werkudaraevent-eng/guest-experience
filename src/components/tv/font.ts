import { Marcellus } from "next/font/google";

/*
 * The type of the welcome slide (3 Dec 2026, from the office's feedback on the signage: "Font
 * Optima / Marcellus"). Optima is Apple's; Marcellus is the free face of the same kind, served
 * from this site. tv.module.css reads it as --tv-marcellus and falls back to Optima, Candara and
 * Georgia, so a TV that cannot load it still shows a face of the same kind.
 */
export const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--tv-marcellus", display: "swap" });
