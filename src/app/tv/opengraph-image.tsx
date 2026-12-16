import { APP_PREVIEW_SIZE, appPreviewCard } from "@/lib/server/app-preview";

export const alt = "TV Announcement · Layar informasi kantor Werkudara Group.";
export const size = APP_PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return appPreviewCard({
    appName: "TV Announcement",
    headline: "Layar Pengumuman & Jadwal Ruangan",
    subtitle: "Tampilan informasi kantor, jadwal ruang rapat, dan ucapan untuk layar TV.",
    badge: "Office Display",
    tone: {
      bg: "#0B1220",
      surface: "#17253B",
      accent: "#38BDF8",
      ink: "#F8FAFC",
      muted: "#CBD5E1",
    },
  });
}
