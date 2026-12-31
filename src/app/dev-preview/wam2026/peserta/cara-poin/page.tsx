import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { PointGuideScreen } from "@/components/main-wam/peserta/saya/PointGuideScreen";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Panduan misi (under Misi) with the default rules (dev-preview): ?lang=en. */
export default async function PreviewPointGuide({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const lang = previewLang(await searchParams);
  return <Frame path={mainWamPath.pointGuide} now={previewTime({ waktu: "pemaparan" })} lang={lang}>
    <PointGuideScreen rules={DEFAULT_POINT_RULES} fair />
  </Frame>;
}
