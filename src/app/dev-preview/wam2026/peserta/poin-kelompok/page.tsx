import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { TeamPointsScreen } from "@/components/main-wam/peserta/kelompok/TeamPointsScreen";
import type { TeamPointSources } from "@/lib/main-wam/poin-kelompok";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

const SAMPLE: TeamPointSources = {
  bingo: { size: 4, cell: { min: 75, max: 150 }, line: 100, full: 500, max: 3300 },
  free: { points: 50, max: 5 },
  rides: { min: 100, max: 300 },
  karaoke: { max: 1000, bodWeight: 60 },
  votes: [{ title: "AI Workshop", max: 1000 }],
  missionTeam: { min: 40, max: 200 },
  missionOwn: { min: 40, max: 120 },
  train: [{ title: "Guess the Spot", person: false, max: 550 }, { title: "Guess the Person", person: true, max: 500 }],
  momen: true,
  karbon: 30,
  olympics: [300, 200, 100],
};

/** Poin kelompok with sample numbers (dev-preview): ?lang=en. */
export default async function PreviewTeamPoints({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const lang = previewLang(await searchParams);
  return <Frame path={mainWamPath.teamPoints} now={previewTime({ waktu: "pemaparan" })} lang={lang}>
    <TeamPointsScreen sources={SAMPLE} />
  </Frame>;
}
