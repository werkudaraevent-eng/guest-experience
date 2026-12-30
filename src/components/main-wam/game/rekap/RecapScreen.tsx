import { Card, EmptyState, GroupBadge, SectionHeader } from "@/components/main-wam/ui";
import { ScreenContent } from "@/components/main-wam/shell";
import type { RecapView } from "@/lib/main-wam/rekap";
import { ScreenRefresh } from "./ScreenRefresh";
import { RecapFacts, RecapTeamView } from "./RecapTeamView";
import css from "./rekap.module.css";

/** A game's recap on the participants' phones: what everyone did together, their own part, their kelompok with its photos, and the ranking the podium told. */
export function RecapScreen({ view }: { view: RecapView }) {
  const { game, team, mine, ranking, favorit } = view;
  return <ScreenContent>
    <h2 className={css.lead}>{view.headline}</h2>
    {mine.length > 0 && <section aria-labelledby="rekap-saya"><SectionHeader title={<span id="rekap-saya">Hasilmu</span>} /><Card><RecapFacts facts={mine} /></Card></section>}
    {team && <section aria-labelledby="rekap-kelompokmu"><SectionHeader title={<span id="rekap-kelompokmu">Kelompokmu</span>} /><Card><RecapTeamView team={team} /></Card></section>}
    {ranking.length > 0 && <section aria-labelledby="rekap-urutan">
      <SectionHeader title={<span id="rekap-urutan">{game === "olympics" ? "Klasemen medali" : "Peringkat"}</span>} />
      <Card>
        <ol className={css.ranks}>{ranking.map(row => <li key={row.number} data-own={row.number === team?.number || undefined}>
          <b className={css.rank}>{row.rank ?? "-"}</b><GroupBadge number={row.number} size="s" /><span className={css.rankName}>{row.name}</span><span className={css.rankValue}>{row.value}</span>
        </li>)}</ol>
        {favorit && <RecapFacts facts={[{ label: "Penampilan Favorit", value: favorit }]} />}
      </Card>
    </section>}
  </ScreenContent>;
}

/** The recap's address before it is told, or after it was taken back: it opens by itself. */
export function RecapWaiting({ title }: { title: string }) {
  return <ScreenContent>
    <ScreenRefresh every={10_000} />
    <EmptyState title="Rekapnya belum diumumkan">Rekap {title} terbuka sendiri di sini sesudah panitia mengumumkannya.</EmptyState>
  </ScreenContent>;
}
