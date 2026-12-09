import { HOSTING_PATH } from "@/lib/routes";

/*
 * Journey Hosting as an installable app ("Tambahkan ke layar utama", 9 Dec 2026): its own name, icon and scope,
 * so it opens full screen at /hosting, apart from WAM, WG People and the guest page. Android draws its launch
 * screen from the background colour and the icon, the same blue as the iPhone launch pictures and the sign-in page in public/hosting.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    id: `${HOSTING_PATH}/`,
    name: "Hosting · Kunjungan Tamu",
    short_name: "Hosting",
    description: "Isi kunjungan tamu ke kantor Werkudara, kirim undangan, dan beri tahu tim GA.",
    lang: "id",
    start_url: `${HOSTING_PATH}/`,
    scope: `${HOSTING_PATH}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#1551A0",
    theme_color: "#1551A0",
    icons: [
      { src: `${HOSTING_PATH}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${HOSTING_PATH}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${HOSTING_PATH}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
