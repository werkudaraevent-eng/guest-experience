import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { KlasemenScreen } from "@/components/main-wam/peserta/klasemen/KlasemenScreen";
import { EMPTY_SCORES, OWN_SOURCES, standingsFor, teamAverage, type DetailedStanding, type GroupDetail } from "@/lib/main-wam/klasemen";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Klasemen WAM with the six sample kelompok (dev-preview): ?tampil=terkunci (a peserta before the ranking is open), ?poin=nol (no points yet), ?orang=semua (each person's points of every kelompok, as BOD and Panitia see them). */
export default async function PreviewKlasemen({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  // Out of kelompok order on purpose: a place and a kelompok number must stay easy to tell apart.
  const points = [[200, 120, 160, 140, 180, 20, 30], [260, 300, 120, 240, 200, 40, 30], [180, 160, 200, 220, 260, 60, 0], [420, 260, 180, 300, 320, 60, 30], [120, 180, 100, 160, 140, 40, 0], [300, 220, 240, 180, 280, 80, 30]];
  const groups: DetailedStanding[] = SAMPLE_GROUPS_V2.slice(0, 6).map((group, index) => {
    const [gts, karaoke, bingo, wahana, misiTogether, momen, karbon] = params.poin === "nol" ? [0, 0, 0, 0, 0, 0, 0] : points[index % points.length];
    // Made-up people: the first ones brought more, the last one nothing yet.
    const size = group.members.length, people: NonNullable<GroupDetail["people"]> = {};
    const sums = { gts: 0, misi: 0, momen: 0, karbon: 0 };
    if (params.poin !== "nol") group.members.slice(0, -1).forEach((member, i) => {
      const own = { gts: Math.max(0, gts * 2 - i * 40), misi: i % 3 === 0 ? 50 : 0, momen: Math.max(0, momen * 2 - i * 15), karbon: karbon && i % 2 === 0 ? 30 : 0 };
      people[member.id] = own;
      for (const key of OWN_SOURCES) sums[key] += own[key];
    });
    const detail: GroupDetail = { members: size, misiTogether, sums, people };
    const average = (key: keyof typeof sums) => teamAverage(sums[key], size);
    return { id: group.id, number: group.number, name: group.name, members: group.members.map(m => ({ id: m.id, name: m.name, department: m.department })),
      detail, scores: { ...EMPTY_SCORES, gts: average("gts"), karaoke, bingo, wahana, misi: misiTogether + average("misi"), momen: average("momen"), karbon: average("karbon"), adjustment: params.poin === "nol" ? 0 : [0, 0, 50, 0, 0, 0][index] } };
  });
  const locked = params.tampil === "terkunci";
  return <Frame path="/wam2026/klasemen" now={previewTime({ waktu: "pemaparan" })}>
    <KlasemenScreen canPeek={!locked} revealed={false} groups={locked ? [] : standingsFor(groups, { all: params.orang === "semua", groupId: groups[2]?.id ?? null })} myGroupId={groups[2]?.id ?? null} />
  </Frame>;
}
