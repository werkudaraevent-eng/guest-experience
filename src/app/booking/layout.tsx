import type { Metadata } from "next";
import type { ReactNode } from "react";
import { byJourney } from "@/lib/app-metadata";
import { bookingPath } from "@/lib/routes";

const BOOKING_DESCRIPTION = "Pesan ruang rapat dan cek jadwal ruangan kantor Werkudara Group.";
const BOOKING_PREVIEW = { url: bookingPath.opengraph, width: 1080, height: 1080, alt: "Booking Kantor: pesan ruang rapat dan cek jadwal ruangan Werkudara Group." };

/** Booking Kantor: the office's booking app, for people signed in only. */
export const metadata: Metadata = {
  title: { default: "Booking Kantor", template: "%s · Booking Kantor" },
  description: BOOKING_DESCRIPTION,
  applicationName: "Booking Kantor",
  manifest: bookingPath.manifest,
  icons: { icon: bookingPath.icon, apple: bookingPath.appleIcon },
  appleWebApp: { capable: true, title: "Booking Kantor", statusBarStyle: "default" },
  openGraph: {
    title: "Booking Kantor",
    description: BOOKING_DESCRIPTION,
    siteName: byJourney("Booking Kantor"),
    type: "website",
    locale: "id_ID",
    images: [BOOKING_PREVIEW],
  },
  twitter: { card: "summary", title: "Booking Kantor", description: BOOKING_DESCRIPTION, images: [BOOKING_PREVIEW.url] },
  robots: { index: false },
};

export default function BookingLayout({ children }: { children: ReactNode }) {
  return children;
}
