import { APP_PREVIEW_SIZE, appPreviewCard } from "@/lib/server/app-preview";

export const alt = "WAM 2026 · Portal peserta Werkudara Annual Meeting.";
export const size = APP_PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return appPreviewCard({
    appName: "WAM 2026",
    headline: "WAM 2026 · Portal Peserta",
    subtitle: "Rundown acara, misi, momen bersama, kamar, dan kuis interaktif.",
    badge: "Annual Meeting 2026",
    tone: {
      bg: "#050914",
      surface: "#111A2E",
      accent: "#60A5FA",
      ink: "#F8FAFC",
      muted: "#CBD5E1",
    },
  });
}
