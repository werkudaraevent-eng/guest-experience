import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { KlasemenScreen } from "@/components/main-wam/peserta/klasemen/KlasemenScreen";
import { EMPTY_SCORES, type GroupStanding } from "@/lib/main-wam/klasemen";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Klasemen WAM with the six sample kelompok (dev-preview): ?tampil=terkunci (a participant before Award Night) or terbuka (the ranking is open to everyone), ?poin=nol (no points yet). */
export default async function PreviewKlasemen({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  // Out of kelompok order on purpose: a place and a kelompok number must stay easy to tell apart.
  const points = [[200, 120, 160, 140, 180, 20, 30], [260, 300, 120, 240, 200, 40, 30], [180, 160, 200, 220, 260, 60, 0], [420, 260, 180, 300, 320, 60, 30], [120, 180, 100, 160, 140, 40, 0], [300, 220, 240, 180, 280, 80, 30]];
  const groups: GroupStanding[] = SAMPLE_GROUPS_V2.slice(0, 6).map((group, index) => {
    const [gts, karaoke, bingo, wahana, misi, momen, karbon] = params.poin === "nol" ? [0, 0, 0, 0, 0, 0, 0] : points[index % points.length];
    return { id: group.id, number: group.number, name: group.name, members: group.members.map(m => ({ id: m.id, name: m.name, department: m.department })),
      scores: { ...EMPTY_SCORES, gts, karaoke, bingo, wahana, misi, momen, karbon, adjustment: params.poin === "nol" ? 0 : [0, 0, 50, 0, 0, 0][index] } };
  });
  const locked = params.tampil === "terkunci";
  return <Frame path="/wam2026/klasemen" now={previewTime({ waktu: "pemaparan" })}>
    <KlasemenScreen canPeek={!locked} revealed={params.tampil === "terbuka"} groups={locked ? [] : groups} myGroupId={groups[2]?.id ?? null} />
  </Frame>;
}
