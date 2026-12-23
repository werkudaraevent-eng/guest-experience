import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { BerandaWrappedCard } from "@/components/main-wam/peserta/wrapped/BerandaWrappedCard";
import { WrappedScreen } from "@/components/main-wam/peserta/wrapped/WrappedScreen";
import { SAMPLE_WRAPPED, SAMPLE_WRAPPED_EMPTY } from "@/lib/main-wam/wrapped-sample";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** WAM 2026 Wrapped v2 with sample numbers (dev-preview): ?status=kosong (no data) | kartu (the Beranda card). */
export default async function PreviewWrapped({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const lang = previewLang(params);
  const now = previewTime({ waktu: "teamBuilding" });
  if (params.status === "kartu") return <Frame path={mainWamPath.home} now={now} lang={lang}><div style={{ padding: 16 }}><BerandaWrappedCard /></div></Frame>;
  return <Frame path={mainWamPath.wrapped} now={now} lang={lang}>
    <WrappedScreen data={params.status === "kosong" ? SAMPLE_WRAPPED_EMPTY : SAMPLE_WRAPPED} closeHref="/dev-preview/wam2026/peserta/wrapped?status=kartu" />
  </Frame>;
}
