import { Cinzel, Cormorant_Garamond, Great_Vibes, Plus_Jakarta_Sans } from "next/font/google";

/*
 * Wishing Corner (10 Dec 2026), after the event's key visual "A Thousand Wishes — One Christmas, One Light": spaced capitals
 * (Cinzel), a script line (Great Vibes), the wishes in an italic book serif (Cormorant Garamond) and a plain sans for the
 * phone's fields (Plus Jakarta Sans). One call per family (Turbopack: one entry per query).
 */
export const wishCaps = Cinzel({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--wish-caps", display: "swap" });
export const wishScript = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--wish-script", display: "swap" });
export const wishSerif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], variable: "--wish-serif", display: "swap" });
export const wishBody = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--wish-body", display: "swap" });
export const wishFonts = `${wishCaps.variable} ${wishScript.variable} ${wishSerif.variable} ${wishBody.variable}`;
