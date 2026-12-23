"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Cookie, Search } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent, Stack } from "@/components/main-wam/shell";
import {
  Avatar, Button, Card, CardHead, Chip, EmptyState, List, ListRow, ProgressBar, Segmented, Skeleton, SkeletonGroup, SrOnly, Text, TextField,
} from "@/components/main-wam/ui";
import { searchSnackPeople, type SnackPerson, type SnacksView } from "@/lib/main-wam/navigator-cemilan";
import css from "./navigator.module.css";

type Tab = "rekap" | "orang";

/**
 * Cemilan peserta (Navigator WAM, prototipe layar 5): Rekap (each snack and drink of 21c, most picked first, out
 * of the people who picked) and Per orang (search by name; each person's 21b in their own words and their 21c
 * picks as chips). Nothing else of the questionnaire is on this screen: the server sends only 21b and 21c.
 */
export function SnacksScreen({ view }: { view: SnacksView }) {
  const t = useT();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("rekap");
  if (view.state === "waiting") return <ScreenContent>
    <EmptyState icon={<Cookie />} title={t("navigator.cemilan.waiting.title")}>{t("navigator.cemilan.waiting.body")}</EmptyState>
  </ScreenContent>;
  if (view.state === "failed") return <ScreenContent>
    <EmptyState icon={<Cookie />} title={t("navigator.cemilan.error.title")}
      action={<Button variant="secondary" onClick={() => router.refresh()}>{t("navigator.cemilan.retry")}</Button>}>{t("navigator.cemilan.error.body")}</EmptyState>
  </ScreenContent>;
  return <ScreenContent>
    <Text variant="body-small" color="2">{t("navigator.cemilan.source")}</Text>
    <Segmented<Tab> label={t("navigator.cemilan.view")} value={tab} onChange={setTab}
      options={[{ value: "rekap", label: t("navigator.cemilan.tab.rekap") }, { value: "orang", label: t("navigator.cemilan.tab.people") }]} />
    {tab === "rekap" ? <Recap view={view} /> : <People people={view.people} />}
  </ScreenContent>;
}

function Recap({ view }: { view: Extract<SnacksView, { state: "ok" }> }) {
  const t = useT();
  const { lang } = useLang();
  const count = (value: number) => value.toLocaleString(lang === "en" ? "en-US" : "id-ID");
  if (!view.answered) return <EmptyState icon={<Cookie />} title={t("navigator.cemilan.empty.title")}>{t("navigator.cemilan.empty.body")}</EmptyState>;
  return <Card as="section" aria-label={t("navigator.cemilan.top")}>
    <CardHead icon={Cookie} title={t("navigator.cemilan.top")} sub={t("navigator.cemilan.answered", { n: count(view.answered), m: count(view.participants) })} />
    {view.pickers && view.tally.length
      ? <div className={css.bars}>
        {view.tally.map(item => <ProgressBar key={item.option} label={item.option} value={item.count} max={view.pickers} thin
          valueText={t("navigator.cemilan.count", { n: count(item.count) })} />)}
      </div>
      : <Text variant="body-small" color="2">{t("navigator.cemilan.noPicks")}</Text>}
  </Card>;
}

function People({ people }: { people: SnackPerson[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const shown = useMemo(() => searchSnackPeople(people, query), [people, query]);
  return <Stack>
    <TextField label={<SrOnly>{t("navigator.cemilan.search")}</SrOnly>} className={css.noLabel} search icon={<Search />} placeholder={t("navigator.cemilan.search")}
      value={query} onChange={event => setQuery(event.target.value)} type="search" enterKeyHint="search" autoComplete="off" />
    {shown.length
      ? <List label={t("navigator.cemilan.tab.people")}>
        {shown.map(person => <ListRow key={person.id} className={css.person} leading={<Avatar name={person.name} photo={person.photo} />} title={person.name}
          sub={<PersonAnswer person={person} />} />)}
      </List>
      : <EmptyState size="s" headingLevel={3} icon={<Search />} title={t("navigator.cemilan.noMatch")} />}
  </Stack>;
}

/** One person's answer, all inline elements (it sits in the row's line). */
function PersonAnswer({ person }: { person: SnackPerson }) {
  const t = useT();
  if (!person.favourite && !person.picks.length) return <>{t("navigator.cemilan.noAnswer")}</>;
  return <span className={css.answer}>
    {person.favourite && <span className={css.quote}>&ldquo;{person.favourite}&rdquo;</span>}
    {person.picks.length > 0 && <span className={css.chips} role="list" aria-label={t("navigator.cemilan.picks")}>
      {person.picks.map(pick => <span key={pick} role="listitem"><Chip>{pick}</Chip></span>)}
    </span>}
  </span>;
}

/** Cemilan peserta while it loads: the line, the two tabs, and the recap card. */
export function SnacksSkeleton() {
  const t = useT();
  return <ScreenContent>
    <SkeletonGroup label={t("navigator.cemilan.loading")}>
      <Stack>
        <Skeleton shape="line" width="80%" />
        <Skeleton shape="block" height={44} />
        <Skeleton shape="card" height={320} />
      </Stack>
    </SkeletonGroup>
  </ScreenContent>;
}
