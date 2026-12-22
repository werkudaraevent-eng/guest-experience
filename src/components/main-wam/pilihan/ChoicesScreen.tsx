"use client";

import { Hourglass, ListChecks } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Card, CardHead, EmptyState, List, ListRow, Pill, SectionHeader } from "@/components/main-wam/ui";
import type { ChoiceView } from "@/lib/main-wam/pilihan";
import { mainWamPath } from "@/lib/routes";
import { dayTime } from "./time";

/** Open first (the soonest to close on top), then the closed ones (the latest closed on top). */
export function orderChoices(choices: readonly ChoiceView[]): { open: ChoiceView[]; closed: ChoiceView[] } {
  const at = (choice: ChoiceView) => Date.parse(choice.closesAt);
  return {
    open: choices.filter(choice => !choice.closed).sort((a, b) => Number(!!a.answeredAt) - Number(!!b.answeredAt) || at(a) - at(b)),
    closed: choices.filter(choice => choice.closed).sort((a, b) => at(b) - at(a)),
  };
}

/** Pilihan (21c): every choice that reached me, open ones first; each row opens it. */
export function ChoicesScreen({ migrated, choices }: { migrated: boolean; choices: ChoiceView[] }) {
  const t = useT();
  const { lang } = useLang();
  if (!migrated) return <ScreenContent><Card as="article"><CardHead icon={<Hourglass />} title={t("peserta.waiting.title")} sub={t("pilihan.waiting.body")} /></Card></ScreenContent>;
  if (!choices.length) return <ScreenContent><EmptyState icon={<ListChecks />} title={t("pilihan.empty.title")}>{t("pilihan.empty.body")}</EmptyState></ScreenContent>;
  const { open, closed } = orderChoices(choices);
  const row = (choice: ChoiceView) => <ListRow key={choice.id} title={choice.title} href={mainWamPath.choice(choice.id)}
    sub={choice.closed ? t("pilihan.closed") : t("pilihan.closesAt", { when: dayTime(choice.closesAt, lang) })}
    trailing={choice.answeredAt ? <Pill tone="success">{t("pilihan.list.answered")}</Pill> : choice.closed ? undefined : <Pill tone="primary">{t("pilihan.list.waiting")}</Pill>} />;
  return <ScreenContent>
    {open.length > 0 && <ScreenSection label={t("pilihan.list.openSection")}>
      <SectionHeader title={t("pilihan.list.openSection")} />
      <List>{open.map(row)}</List>
    </ScreenSection>}
    {closed.length > 0 && <ScreenSection label={t("pilihan.list.closedSection")}>
      <SectionHeader title={t("pilihan.list.closedSection")} />
      <List>{closed.map(row)}</List>
    </ScreenSection>}
  </ScreenContent>;
}
