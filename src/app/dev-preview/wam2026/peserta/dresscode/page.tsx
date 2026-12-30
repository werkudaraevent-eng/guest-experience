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

/** Dresscode dan bawaan (dev-preview); ?varian=undangan the invitation, ?varian=amplop its envelope (&video=<address> its film, &nama= a name, &hari=h the day itself), ?lang=en. */
export default async function PreviewDresscode({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const invitation = params.varian === "undangan" || params.varian === "amplop";
  return <Frame path={invitation ? mainWamPath.awardNight : mainWamPath.dresscode()} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    {invitation
      ? <><BerandaUndanganCard href="#undangan" /><AwardNightScreen fullName={params.nama || "Rani Contoh"} video={params.video ?? null} dateLine="Kamis, 7 Januari 2027, 18.00 WIB" tonight={params.hari === "h"} day={"Kamis\n7 Jan"} time={"18.00\nsampai 23.00"} place="Klub Bunga Hotel" dresscode="" sessionHref="#sesi" dresscodeHref="#award" serial="NO. 014 / 060" opened={params.varian === "undangan"} preview /></>
      : <DresscodeScreen />}
  </Frame>;
}
