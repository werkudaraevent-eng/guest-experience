import Link from "next/link";
import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { LangProvider } from "@/components/main-wam/i18n";
import { MainWamShell } from "@/components/main-wam/shell";
import { MainWamTheme } from "@/components/main-wam/theme";
import { BerandaScreen } from "@/components/main-wam/peserta/beranda/BerandaScreen";
import { BerandaWelcomeCard } from "@/components/main-wam/peserta/selamat-datang/BerandaWelcomeCard";
import { WelcomeCardScreen } from "@/components/main-wam/peserta/selamat-datang/WelcomeCardScreen";
import type { HomeData } from "@/lib/main-wam/peserta/home";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { WELCOME_TEXT } from "@/lib/main-wam/kiriman";
import { sampleSettings } from "@/lib/main-wam/sample";
import { mainWamPath } from "@/lib/routes";
import css from "./notifikasi.module.css";
import { previewHome, previewTime, previewViewer } from "../sample";

export const dynamic = "force-dynamic";

/** The sample's check-in told as the published rundown has it (5 Jan, 19.30 to 20.30, Klub Bunga Hotel), so the owner sees the real moment. */
const asPublished = (data: HomeData): HomeData => JSON.parse(JSON.stringify(data)
  .replaceAll("15.30–16.30", "19.30–20.30").replaceAll("Lobby hotel", "Klub Bunga Hotel").replaceAll("Check-in & penyambutan", "Check-in dan refreshment"));

const HERE = "/dev-preview/wam2026/peserta/selamat-datang";

/** Kartu selamat datang di kamar (dev-preview): the card itself; ?status=notifikasi (the phone's lock screen), ?status=beranda (its card, first on Beranda), ?status=selesai (Beranda once it was opened), ?status=dibuka (no fold), ?nama= any name. */
export default async function PreviewWelcomeCard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = previewTime({ hari: "1", jam: "15:50" });
  const viewer = previewViewer(params.peran);
  const name = params.nama || viewer.name;
  if (params.status === "notifikasi") return <main className={css.lock}>
    <p className={css.clock}>19.40</p>
    <p className={css.date}>Selasa, 5 Januari</p>
    <Link className={css.push} href={HERE}>
      <img src="/wam/icon-192.png" width={40} height={40} alt="" />
      <span><span className={css.from}>WAM 2026 · sekarang</span><strong>{name}, selamat datang di kamarmu</strong><span>Ada kartu kecil dan cemilan untukmu. Ketuk untuk membuka.</span></span>
    </Link>
  </main>;
  if (params.status === "beranda" || params.status === "selesai") return <Frame path={mainWamPath.home} now={previewTime({ hari: "1", jam: "19:40" })}>
    <BerandaScreen data={asPublished(previewHome(now, viewer, sampleSettings(), null, false, "id"))} serverNow={now.toISOString()} since={hhmm(now.toISOString(), "id")} live={false}
      slots={{ special: params.status === "beranda" ? <BerandaWelcomeCard name={name} href={HERE} /> : null }} />
  </Frame>;
  // The frame is written here: its back button stays inside the preview.
  return <MainWamTheme mode="light"><LangProvider lang="id">
    <MainWamShell screen={{ tab: "beranda", level: "detail", title: "Kartu untukmu", back: { href: `${HERE}?status=selesai`, title: "Beranda" } }} unread={0}>
    <WelcomeCardScreen preview name={name} text={WELCOME_TEXT} homeHref={`${HERE}?status=selesai`} opened={params.status === "dibuka"} />
    </MainWamShell>
  </LangProvider></MainWamTheme>;
}
