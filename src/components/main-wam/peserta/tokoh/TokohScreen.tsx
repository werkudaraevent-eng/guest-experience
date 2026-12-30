"use client";

import { useCallback, useMemo, useState } from "react";
import { IdCard, Search } from "lucide-react";
import type { RoommateView } from "@/lib/main-wam/peserta/roommate";
import { sampleRoommate } from "@/lib/main-wam/sample-roommate";
import { searchTokoh, tokohKinds, type TokohEntry } from "@/lib/main-wam/tokoh";
import { mainWamApi } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { ScreenContent, Stack } from "@/components/main-wam/shell";
import { ChipRow, EmptyState, FilterChip, Skeleton, SkeletonGroup, SrOnly, TextField } from "@/components/main-wam/ui";
import { mwRequest } from "../request";
import { CardArt } from "../saya/FigureCard";
import { RoommateSheet } from "../saya/RoommateSheet";
import css from "./tokoh.module.css";

/**
 * Tokoh teman: everyone's character card, as Pra WAM's Rekan gallery (search, filter by type, number order), each with
 * the MBTI type and the role in the team. A tap opens that person's profile, the same sheet as a roommate's.
 */
export function TokohScreen({ entries, sample }: { entries: TokohEntry[]; /** Dev-preview only: profiles open with sample answers. */ sample?: boolean }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<string | null>(null);
  const [opened, setOpened] = useState<TokohEntry | null>(null);
  const [views, setViews] = useState<Record<string, RoommateView>>({});
  const kinds = useMemo(() => tokohKinds(entries), [entries]);
  const shown = useMemo(() => searchTokoh(entries, query, kind), [entries, query, kind]);
  const keep = useCallback((view: RoommateView) => setViews(current => ({ ...current, [view.person.id]: view })), []);
  const load = useCallback(async (id: string): Promise<RoommateView> => {
    const entry = sample ? entries.find(item => item.id === id) : null;
    if (entry) return { ...sampleRoommate(entry), habits: [], mbti: entry.mbti, card: entry.card };
    return (await mwRequest<{ view: RoommateView }>(mainWamApi.colleague(id))).data.view;
  }, [entries, sample]);

  if (!entries.length) return <ScreenContent><EmptyState icon={<IdCard />} title={t("peserta.tokoh.empty")}>{t("peserta.tokoh.emptyBody")}</EmptyState></ScreenContent>;
  return <ScreenContent>
    <Stack>
      <TextField label={<SrOnly>{t("peserta.tokoh.search")}</SrOnly>} className={css.noLabel} search icon={<Search />} placeholder={t("peserta.tokoh.search")}
        value={query} onChange={event => setQuery(event.target.value)} type="search" enterKeyHint="search" autoComplete="off" />
      {kinds.length > 1 && <ChipRow scroll label={t("peserta.tokoh.filter")}>
        <FilterChip selected={!kind} onClick={() => setKind(null)}>{t("peserta.tokoh.all")}</FilterChip>
        {kinds.map(item => <FilterChip key={item.kind} selected={kind === item.kind} onClick={() => setKind(kind === item.kind ? null : item.kind)}>{`${item.kind} (${item.count})`}</FilterChip>)}
      </ChipRow>}
      <p className={css.count} role="status">{shown.length === entries.length ? t("peserta.tokoh.count", { n: entries.length }) : t("peserta.tokoh.countOf", { n: shown.length, total: entries.length })}</p>
      {shown.length
        ? <ul className={css.grid}>
          {shown.map(entry => {
            const facts = [entry.mbti, entry.role].filter(Boolean).join(" · ");
            return <li key={entry.id}>
              <button type="button" className={css.tile} aria-haspopup="dialog" onClick={() => setOpened(entry)}>
                <span className={css.picture} aria-hidden><CardArt card={entry.card} alt="" scale={0.35} eager={false} /></span>
                <span className={css.name}>{entry.me ? t("peserta.room.you", { name: entry.name }) : entry.name}</span>
                <span className={css.line}>{entry.card.name} · {entry.card.tier}</span>
                {facts && <span className={css.facts}>{facts}</span>}
              </button>
            </li>;
          })}
        </ul>
        : <EmptyState size="s" headingLevel={2} icon={<Search />} title={t("peserta.tokoh.none")} />}
    </Stack>
    {opened && <RoommateSheet person={opened} role={opened.role} title={t("peserta.tokoh.profile")} view={views[opened.id]} onLoaded={keep} load={load} onClose={() => setOpened(null)} />}
  </ScreenContent>;
}

/** Tokoh teman while it loads: the search, the chips, and the first cards. */
export function TokohSkeleton() {
  const t = useT();
  return <ScreenContent>
    <SkeletonGroup label={t("peserta.tokoh.loading")}>
      <Stack>
        <Skeleton shape="block" height={48} />
        <Skeleton shape="line" width="80%" />
        <div className={css.grid}>{[1, 2, 3, 4].map(item => <Skeleton key={item} shape="block" height={250} />)}</div>
      </Stack>
    </SkeletonGroup>
  </ScreenContent>;
}
