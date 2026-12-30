import { BOOKING_PATH, bookingPath } from "@/lib/routes";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    id: BOOKING_PATH,
    name: "Booking Ruangan",
    short_name: "Booking",
    description: "Pesan ruang rapat dan kelola jadwal ruangan kantor Werkudara Group.",
    lang: "id",
    start_url: BOOKING_PATH,
    scope: BOOKING_PATH,
    display: "standalone",
    background_color: "#F5F7FA",
    theme_color: "#006EC1",
    icons: [
      { src: bookingPath.icon, sizes: "64x64", type: "image/png", purpose: "any" },
      { src: bookingPath.appleIcon, sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
