import { Montserrat, Source_Sans_3 } from "next/font/google";

/*
 * Main WAM's type (FigCraft A Krem): Montserrat for display (titles, headings, numbers, kickers)
 * and Source Sans 3 for body text and UI labels. Both are served from this site by next/font.
 * theme.module.css reads --mw-font-montserrat and --mw-font-source-sans.
 * Tests mock this module: next/font only runs inside Next's compiler.
 */
export const montserrat = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--mw-font-montserrat", display: "swap" });
export const sourceSans = Source_Sans_3({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--mw-font-source-sans", display: "swap" });

/** Compatibility aliases for any legacy imports. */
export const jakarta = sourceSans;
export const barlow = montserrat;

/** Class names to put on the theme root so the font variables exist under it. */
export const mainWamFontVars = `${montserrat.variable} ${sourceSans.variable}`;
