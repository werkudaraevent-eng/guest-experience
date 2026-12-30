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
      { src: bookingPath.icon("icon-192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: bookingPath.icon("icon-512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: bookingPath.icon("icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
