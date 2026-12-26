import { Compass, Gamepad2, Mic, Sparkles, Target, Trophy, Vote } from "lucide-react";
import { LiveSwitches } from "@/components/main-wam/layar/LiveSwitches";
import { ScreenContent } from "@/components/main-wam/shell";
import { IconBox, List, ListRow } from "@/components/main-wam/ui";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Game dan misi · WAM", robots: { index: false } };

export default async function PanitiaGameHubPage() {
  await requireActionPage("kelola", "/wam2026/kelola/game");
  return (
    <ScreenContent>
      <List>
        <ListRow leading={<IconBox icon={<Compass />} />} title="Guess the Spot" sub="Buka 1 jam, +15 menit, tutup sesi, lihat slot foto" href="/wam2026/kelola/game/gts" />
        <ListRow leading={<IconBox icon={<Gamepad2 />} />} title="Night Bingo" sub="Tinjauan foto, audit lolos, dan pratinjau layar TV" href="/wam2026/kelola/game/bingo" />
        <ListRow leading={<IconBox icon={<Mic />} />} title="Karaoke Battle" sub="Buka penilaian, urutan tampil, dan layar TV" href="/wam2026/kelola/game/karaoke" />
        <ListRow leading={<IconBox icon={<Sparkles />} />} title="Wahana Jatim Park 1" sub="Tinjau foto dan saklar Aktif/Nonaktif per wahana" href="/wam2026/kelola/game/wahana" />
        <ListRow leading={<IconBox icon={<Vote />} />} title="Vote umum" sub="Buat, ubah, buka, dan tutup vote" href="/wam2026/kelola/game/vote" />
        <ListRow leading={<IconBox icon={<Target />} />} title="Persetujuan Misi" sub="Setuju atau tolak bukti misi Kelompok dan Mandiri" href="/wam2026/kelola/game/misi" />
        <ListRow leading={<IconBox icon={<Trophy />} tone="awarding" />} title="Finalisasi Award Night" sub="Kunci skor final dan kendali layar 5 tahap" href="/wam2026/kelola/game/award-night" />
      </List>
      <LiveSwitches initial={await liveGames()} />
    </ScreenContent>
  );
}
