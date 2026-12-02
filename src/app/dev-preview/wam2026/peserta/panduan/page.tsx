import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { CarbonGuideScreen } from "@/components/main-wam/peserta/panduan/CarbonGuide";
import { GuideScreen } from "@/components/main-wam/peserta/panduan/GuideScreen";
import { GuidesScreen } from "@/components/main-wam/peserta/panduan/GuidesScreen";
import { ListSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { CARBON_GUIDE_SLUG } from "@/lib/main-wam/peserta/carbon-training";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { shownGuides } from "@/lib/main-wam/peserta/guides";
import { sampleGuides, sampleSettings } from "@/lib/main-wam/sample";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/**
 * L04 Panduan with sample data (dev-preview): ?status=memuat|offline|kosong, ?isi=<slug> (one guide's page), ?isi=jejak-karbon
 * (the built-in Jejak karbon training, KONTRAK 44) with ?bagian=1..9 (which of its nine screens) and ?semua=1 (the list of parts open),
 * ?tanpa=karbon (the list without the training: module off).
 */
export default async function PreviewGuides({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const lang = previewLang(params);
  const now = previewTime({ waktu: "pemaparan" });
  if (params.isi === CARBON_GUIDE_SLUG) {
    return <Frame path={mainWamPath.guide(CARBON_GUIDE_SLUG)} now={now} lang={lang}>
      <CarbonGuideScreen initialStep={(Number(params.bagian) || 1) - 1} partsOpen={params.semua === "1"} />
    </Frame>;
  }
  const one = params.isi ? sampleGuides.find(guide => guide.slug === params.isi) : null;
  if (one) {
    const event = sampleSettings().event;
    return <Frame path={mainWamPath.guide(one.slug)} now={now} lang={lang}>
      <GuideScreen guide={{ ...one, file: one.kind === "denah" ? null : one.file }} hotel={one.kind === "hotel" ? { name: event.hotel, address: event.address } : null} />
    </Frame>;
  }
  if (params.status === "memuat") return <Frame path={mainWamPath.guides} now={now} lang={lang}><ListSkeleton label="Memuat panduan" groups={[4]} /></Frame>;
  return <Frame path={mainWamPath.guides} now={now} lang={lang}>
    <GuidesScreen migrated guides={params.status === "kosong" ? [] : shownGuides(sampleGuides)} since={hhmm(new Date(now.getTime() - 120_000).toISOString(), lang)} forceOffline={params.status === "offline"} carbonTraining={params.tanpa !== "karbon"} />
  </Frame>;
}
