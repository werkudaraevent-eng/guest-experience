import { KlasemenScreen } from "@/components/main-wam/peserta/klasemen/KlasemenScreen";
import { groupStandings } from "@/lib/server/main-wam/klasemen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { missionSettings } from "@/lib/server/main-wam/misi/read";
import { mainWamPeople } from "@/lib/server/main-wam/people";

export const dynamic = "force-dynamic";
export const metadata = { title: "Klasemen WAM · WAM", robots: { index: false } };

export default async function KlasemenPage() {
  const { viewer } = await requireMainWamPage("/wam2026/klasemen");
  const misiCfg = await missionSettings().catch(() => null);
  const revealed = misiCfg?.leaderboardOpen ?? false;
  // Nothing is read while the ranking is closed: everyone gets the empty state (owner, 26 Dec 2026).
  const groups = revealed ? await groupStandings().catch(() => []) : [];
  // A kelompok row opens its members (owner, 24 Dec 2026): their profile photos, nothing more. The people
  // map is the one groupStandings already read this request; a failed read leaves the initials.
  const people = groups.length ? await mainWamPeople().catch(() => null) : null;
  const photos: Record<string, string> = {};
  for (const group of groups) for (const member of group.members) {
    const photo = people?.get(member.id)?.photo;
    if (photo) photos[member.id] = photo;
  }
  return <KlasemenScreen revealed={revealed} groups={groups} myGroupId={viewer.group?.id ?? null} photos={photos} />;
}
