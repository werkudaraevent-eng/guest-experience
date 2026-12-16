import { APP_PREVIEW_SIZE, appPreviewCard } from "@/lib/server/app-preview";

export const alt = "Kuis Live WAM · Layar besar kuis interaktif.";
export const size = APP_PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return appPreviewCard({
    appName: "Kuis Live WAM",
    headline: "Kuis Live Interaktif WAM",
    subtitle: "Layar utama pertanyaan, hitung mundur, dan peringkat langsung kuis WAM.",
    badge: "Live Stage",
    tone: {
      bg: "#0F172A",
      surface: "#1E293B",
      accent: "#A78BFA",
      ink: "#F8FAFC",
      muted: "#CBD5E1",
    },
  });
}
