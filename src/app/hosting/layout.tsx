import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { jakarta } from "@/components/hr/font";
import hr from "@/components/hr/hr.module.css";
import { LangProvider } from "@/components/hr/lang";
import { marcellus } from "@/components/tv/font";
import { asTheme, THEME_COOKIE, themeColors } from "@/lib/hr/theme";
import { HOSTING_PATH } from "@/lib/routes";

/**
 * Journey Hosting (/hosting, 8 Dec 2026): the phone app for office visits, apart from WAM and WG People
 * but on the same employee account. Indonesian only; light, or dark when the person picks it (Akun → Tampilan, the same choice as WG People).
 */
/** iPhone screens (CSS width, height, pixel ratio) with a launch picture in public/hosting (splash-<px>.png). */
const LAUNCH: [number, number, number][] = [
  [440, 956, 3], [420, 912, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [360, 780, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2], [320, 568, 2],
];
export const metadata: Metadata = {
  title: { default: "Hosting", template: "%s · Hosting" },
  description: "Isi kunjungan tamu ke kantor Werkudara, kirim undangan, dan beri tahu tim GA.",
  applicationName: "Hosting",
  robots: { index: false, follow: false },
  // Its own installable app: the launcher says Hosting, shows Hosting's icon and opens /hosting.
  manifest: `${HOSTING_PATH}/manifest.webmanifest`,
  icons: { icon: [{ url: `${HOSTING_PATH}/icon-192.png`, sizes: "192x192", type: "image/png" }], apple: [{ url: `${HOSTING_PATH}/apple-touch-icon.png`, sizes: "180x180" }] },
  appleWebApp: {
    capable: true, title: "Hosting", statusBarStyle: "default",
    startupImage: LAUNCH.map(([width, height, ratio]) => ({
      url: `${HOSTING_PATH}/splash-${width * ratio}x${height * ratio}.png`,
      media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
};
/** The status bar takes the app's own colour, light or dark as the person picked it (Akun → Tampilan, shared with WG People). */
export async function generateViewport(): Promise<Viewport> {
  const theme = asTheme((await cookies()).get(THEME_COOKIE)?.value);
  return { themeColor: themeColors[theme], colorScheme: theme === "gelap" ? "dark" : "light", viewportFit: "cover" };
}

export default async function HostingLayout({ children }: { children: ReactNode }) {
  const theme = asTheme((await cookies()).get(THEME_COOKIE)?.value);
  return <div id="wg-tema" className={`${jakarta.variable} ${marcellus.variable} ${hr.theme}`} data-tema={theme} lang="id"><LangProvider initial="id">{children}</LangProvider></div>;
}
