import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { PointGuideScreen } from "@/components/main-wam/peserta/saya/PointGuideScreen";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Cara poin dihitung (under Misi) with sample numbers (dev-preview): ?kelompok=tanpa (no kelompok). */
export default async function PreviewPointGuide({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { kelompok } = await searchParams;
  return <Frame path={mainWamPath.pointGuide} now={previewTime({ waktu: "pemaparan" })}>
    <PointGuideScreen rules={DEFAULT_POINT_RULES} figures={{ team: kelompok === "tanpa" ? null : "OPUS", teamPoints: 320, share: 18, mine: 60 }} />
  </Frame>;
}
