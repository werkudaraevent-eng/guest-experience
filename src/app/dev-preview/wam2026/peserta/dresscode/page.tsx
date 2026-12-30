import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { AwardNightScreen } from "@/components/main-wam/peserta/award-night/AwardNightScreen";
import { BerandaUndanganCard } from "@/components/main-wam/peserta/award-night/BerandaUndanganCard";
import { DresscodeScreen } from "@/components/main-wam/peserta/dresscode/DresscodeScreen";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Dresscode dan bawaan (dev-preview); ?varian=kartu its Beranda card, ?varian=undangan the invitation, ?varian=pembuka before it is opened (&video=<address> its film, &nama= a name), ?lang=en. */
export default async function PreviewDresscode({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const invitation = params.varian === "undangan" || params.varian === "pembuka";
  if (params.varian === "kartu") return <Frame path={mainWamPath.home} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}><BerandaUndanganCard href="#undangan" /></Frame>;
  return <Frame path={invitation ? mainWamPath.awardNight : mainWamPath.dresscode()} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    {invitation
      ? <AwardNightScreen fullName={params.nama || "Rani Contoh"} video={params.video ?? null} dateLine="Kamis, 7 Januari 2027, 18.00 WIB" place="Klub Bunga Hotel" sessionHref="#sesi" dresscodeHref="#award" homeHref="#beranda" opened={params.varian === "undangan"} preview />
      : <DresscodeScreen />}
  </Frame>;
}
