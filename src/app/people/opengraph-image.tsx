import { APP_PREVIEW_SIZE, appPreviewCard } from "@/lib/server/app-preview";

export const alt = "WG People: absensi, cuti, dan profil karyawan Werkudara Group.";
export const size = APP_PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return appPreviewCard({
    appName: "WG People",
    headline: "Absensi, Cuti & Profil Karyawan",
    subtitle: "Catat kehadiran, ajukan cuti, dan kelola data kerja harian Werkudara Group.",
    badge: "Karyawan Werkudara",
    tone: {
      bg: "#0F172A",
      surface: "#1E293B",
      accent: "#38BDF8",
      ink: "#F8FAFC",
      muted: "#CBD5E1",
    },
  });
}
