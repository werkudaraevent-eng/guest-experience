import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { byJourney } from "@/lib/app-metadata";
import { resolveWamTheme, WAM_THEME_COLORS, wamBodyStyle } from "@/lib/pra-wam/theme";
import { bookingPath } from "@/lib/routes";
import { readWamLook, readWamTheme } from "@/lib/server/pra-wam/theme";

const BOOKING_DESCRIPTION = "Pesan ruang rapat dan cek jadwal ruangan kantor Werkudara Group.";
const BOOKING_PREVIEW = { url: bookingPath.opengraph, width: 1080, height: 1080, alt: "Booking Ruangan: pesan ruang rapat dan cek jadwal ruangan Werkudara Group." };

/** Booking Ruangan (Booking Ruangan until 30 Des 2026): the office's booking app, for people signed in only. */
export const metadata: Metadata = {
  title: { default: "Booking Ruangan", template: "%s · Booking Ruangan" },
  description: BOOKING_DESCRIPTION,
  applicationName: "Booking Ruangan",
  manifest: bookingPath.manifest,
  icons: { icon: bookingPath.icon("icon-192.png"), apple: bookingPath.icon("apple-touch-icon.png") },
  appleWebApp: { capable: true, title: "Booking Ruangan", statusBarStyle: "default" },
  openGraph: {
    title: "Booking Ruangan",
    description: BOOKING_DESCRIPTION,
    siteName: byJourney("Booking Ruangan"),
    type: "website",
    locale: "id_ID",
    images: [BOOKING_PREVIEW],
  },
  twitter: { card: "summary", title: "Booking Ruangan", description: BOOKING_DESCRIPTION, images: [BOOKING_PREVIEW.url] },
  robots: { index: false },
};

/** One theme-color per device scheme, already set for the person's choice, as in WAM: ThemeSwitch updates both in place. */
export async function generateViewport(): Promise<Viewport> {
  const [look, theme] = await Promise.all([readWamLook(), readWamTheme()]);
  const colors = WAM_THEME_COLORS[look];
  return { viewportFit: "cover", themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors[resolveWamTheme(theme, false)].bar },
    { media: "(prefers-color-scheme: dark)", color: colors[resolveWamTheme(theme, true)].bar },
  ] };
}

/**
 * In Pra WAM's colours (30 Des 2026, the owner): the theme an admin set for WAM (data-wam-look) and
 * the person's own light or dark for this app (data-wam-theme, its cookie kept for /booking), painted
 * from the first paint. No snow here: that belongs to WAM.
 */
export default async function BookingLayout({ children }: { children: ReactNode }) {
  const [look, theme] = await Promise.all([readWamLook(), readWamTheme()]);
  return <div data-wam-look={look} data-wam-theme={theme} style={{ display: "contents" }}><style>{wamBodyStyle(look)}</style>{children}</div>;
}
