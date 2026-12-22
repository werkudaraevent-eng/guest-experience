import { Gamepad2, Leaf, ListChecks, Radio } from "lucide-react";
import { mainWamPath } from "@/lib/routes";
import { BracketCard, IconBox, List, ListRow, PulseDot } from "@/components/main-wam/ui";
import { ScreenContent } from "@/components/main-wam/shell";
import type { AttentionItem, KelolaTile, RunningSession } from "@/lib/main-wam/panitia/attention";
import { KelolaCards } from "./BerandaCards";
import { RankingSwitch } from "./RankingSwitch";
import css from "./panitia.module.css";

/**
 * K01 Panitia, the hub behind the fifth tab: Sedang berjalan, Kelola, Game dan misi,
 * Jejak karbon peserta, saklar peringkat, dan Perlu perhatian.
 */
export function PanitiaHub({ tiles, attention, running = [], rankingOpen }: { tiles: KelolaTile[]; attention: AttentionItem[]; running?: RunningSession[]; rankingOpen?: boolean }) {
  return <ScreenContent>
    {running.length > 0 && <BracketCard as="section" motif="konstelasi" aria-labelledby="mw-berjalan">
      <div className={css.cardHead}><h2 id="mw-berjalan" className={css.cardTitle}>Sedang berjalan</h2><PulseDot /></div>
      <List plain bleed>
        {running.map(item => <ListRow key={item.id} leading={<IconBox icon={<Radio />} tone="neutral" />} title={item.title} sub={item.place ? `${item.time} · ${item.place}` : item.time} href={item.href} />)}
      </List>
    </BracketCard>}
    {rankingOpen !== undefined && <RankingSwitch initial={rankingOpen} />}
    <List>
      <ListRow leading={<IconBox icon={<Gamepad2 />} tone="primary" />} title="Game dan misi" sub="Spot, Bingo, Karaoke, Wahana, Vote, Misi, Award Night" href="/wam2026/kelola/game" />
      <ListRow leading={<IconBox icon={<Leaf />} tone="emisi" />} title="Jejak karbon peserta" sub="Daftar pengisian dan bantu isi per orang" href="/wam2026/kelola/karbon" />
      <ListRow leading={<IconBox icon={<ListChecks />} tone="neutral" />} title="Hasil pilihan" sub="Jawaban peserta dari pengumuman dengan pilihan" href={mainWamPath.choicesManage} />
    </List>
    <KelolaCards tiles={tiles} attention={attention} />
  </ScreenContent>;
}
