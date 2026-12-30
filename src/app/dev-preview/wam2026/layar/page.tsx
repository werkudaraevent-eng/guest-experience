import { notFound } from "next/navigation";
import { LayarTv } from "@/components/main-wam/layar/LayarTv";
import { LiveScreen } from "@/components/main-wam/layar/LiveScreen";
import { MainWamTheme } from "@/components/main-wam/theme";
import { AWARD_SCREEN } from "@/lib/main-wam/award-night";
import { sampleAwardLayar } from "@/lib/main-wam/award-night-sample";
import { isLayarGame, type LayarPhase, type LayarPhoto, type LayarView, type VoteStage } from "@/lib/main-wam/layar";
import { sampleLayar } from "@/lib/main-wam/layar-sample";
import { KARAOKE_SCREEN_MODES } from "@/lib/main-wam/karaoke";
import { isRecapGame } from "@/lib/main-wam/rekap";
import { sampleRecapTv } from "@/lib/main-wam/rekap-sample";
import { mainWamPath } from "@/lib/routes";
import { Frame } from "../peserta/Frame";

export const dynamic = "force-dynamic";
export const metadata = { title: "Layar TV · pratinjau", robots: { index: false } };

/*
 * The five big screens (and ?live=1, the participants' page) with sample data, 404 in production.
 * ?g=guess-the-spot|karaoke|night-bingo|wahana|vote, ?tahap= a phase (belum, jalan, selesai), a Karaoke mode or a
 * Vote stage, "rekap" (Umumkan rekap was pressed), ?foto=1 with sample photos. ?g=award-night&tahap=kosong|karaoke|tampil|peringkat:4|final: Award Night.
 */
const NOW = new Date("2027-01-06T20:12:00+07:00");
const PHOTOS: LayarPhoto[] = [
  { id: "p1", url: "/dev/wam2026-ui/bukti-speed-gravity.jpg", title: "Sepeda udara malam", team: { number: 4, name: "NEON" } },
  { id: "p2", url: "/dev/wam2026-ui/bukti-sharpshooter.jpg", title: "Tantangan basket arcade", team: { number: 1, name: "OPUS" } },
  { id: "p3", url: "/dev/wam2026-ui/bukti-street-food.jpg", title: "Jajanan malam pilihan", team: { number: 6, name: "LUNA" } },
];

function staged(sample: LayarView, tahap: string | undefined, foto: boolean): LayarView {
  const view: LayarView = foto && "photos" in sample ? { ...sample, photos: PHOTOS } : sample;
  if (!tahap || view.game === "wahana") return view;
  if (view.game === "karaoke") return { ...view, mode: KARAOKE_SCREEN_MODES.find(mode => mode === tahap) ?? view.mode };
  if (view.game === "vote") return { ...view, stage: tahap as VoteStage, winners: tahap === "hasil" ? [3, 0, 5].map(i => view.options[i].id) : [] };
  return { ...view, phase: tahap as LayarPhase };
}

export default async function PreviewLayar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { g = "guess-the-spot", tahap, foto, live } = await searchParams;
  if (g === AWARD_SCREEN) return <MainWamTheme mode="dark"><LayarTv initial={sampleAwardLayar(tahap ?? "kosong", NOW)} feedUrl={null} /></MainWamTheme>;
  if (!isLayarGame(g)) notFound();
  if (tahap === "rekap" && isRecapGame(g)) return <MainWamTheme mode="dark"><LayarTv initial={{ ...sampleLayar(g, NOW), closing: sampleRecapTv(g) } as LayarView} feedUrl={null} /></MainWamTheme>;
  const view = staged(sampleLayar(g, NOW), tahap, foto === "1");
  if (live) return <Frame path={mainWamPath.home} now={NOW}><LiveScreen initial={view} feedUrl={null} /></Frame>;
  return <MainWamTheme mode="dark"><LayarTv initial={view} feedUrl={null} /></MainWamTheme>;
}
