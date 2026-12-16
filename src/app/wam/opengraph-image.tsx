import { APP_PREVIEW_SIZE, appPreviewCard } from "@/lib/server/app-preview";

export const alt = "WAM · Werkudara Annual Meeting: jadwal, sesi, dan akun karyawan.";
export const size = APP_PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return appPreviewCard({
    appName: "WAM",
    headline: "Werkudara Annual Meeting",
    subtitle: "Jadwal sesi, check-in acara, kartu apresiasi, dan ruang karyawan.",
    badge: "Annual Meeting",
    tone: {
      bg: "#111827",
      surface: "#1F2937",
      accent: "#F59E0B",
      ink: "#F9FAFB",
      muted: "#D1D5DB",
    },
  });
}
