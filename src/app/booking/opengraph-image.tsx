import { APP_PREVIEW_SIZE, appPreviewCard } from "@/lib/server/app-preview";

export const alt = "Booking Kantor: pesan ruang rapat dan cek jadwal ruangan Werkudara Group.";
export const size = APP_PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return appPreviewCard({
    appName: "Booking Kantor",
    headline: "Pesan Ruang Rapat Kantor",
    subtitle: "Lihat ketersediaan ruangan secara langsung dan atur jadwal meeting tim.",
    badge: "Fasilitas Kantor",
    tone: {
      bg: "#F8FAFC",
      surface: "#E2E8F0",
      accent: "#0F766E",
      ink: "#0F172A",
      muted: "#475569",
    },
  });
}
