"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Camera, Check, CheckCircle2, ChevronRight, Circle, CircleHelp, Hourglass, Lock, RotateCcw, Target, Trophy } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent, ShellActions } from "@/components/main-wam/shell";
import { Banner, Button, EmptyState, EyebrowLabel, IconBox, IconButton, List, ListRow, Pill, ProgressBar, Segmented, Sheet, SrOnly, Text } from "@/components/main-wam/ui";
import { SAMPLE_MISSIONS_KELOMPOK, SAMPLE_MISSIONS_MANDIRI, SAMPLE_POIN } from "@/lib/main-wam/sample-v2";
import { canStart, rulesOf, sections, sharedOpening, whenOf, type MisiView, type MissionItem, type TaggedIn } from "@/lib/main-wam/misi/missions";
import { canResend } from "@/lib/main-wam/misi/verify";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { errorText, misiRequest } from "./request";
import { FromPhotos } from "./FromPhotos";
import { ReqIcon, useNum } from "./MisiParts";
import css from "./misi.module.css";

type Scope = "kelompok" | "mandiri";

/**
 * Halaman Misi (owner, 25 Dec 2026: one figure, one list): the points of the tab, which open Rincian poin, how many
 * missions are done, and the missions in three plain lists. A row is a title, one sentence and the points; the rules,
 * the status in full and the button are in the sheet a row opens. How it all works is in Panduan misi (the top bar).
 * The camera is its own page, never inside the sheet.
 */
export function MisiScreen({ view, initialOpen = null }: { view: MisiView; /** Dev preview only: a mission whose sheet is open from the start. */ initialOpen?: string | null }) {
  const t = useT();
  const { lang } = useLang();
  const num = useNum();
  const [openId, setOpenId] = useState<string | null>(initialOpen);
  const [extra, setExtra] = useState<"photos" | "tagged" | null>(null);
  // Tags lifted here: kept on the page, so the row's count follows and a reopened sheet does not show them again.
  const [untagged, setUntagged] = useState<ReadonlySet<string>>(new Set());
  // Opens on Kelompok, unless there are only the person's own missions (an older list, before the scopes).
  const [scope, setScope] = useState<Scope>(() => view.items.length > 0 && !view.items.some(item => item.scope === "kelompok") ? "mandiri" : "kelompok");
  // Each tab holds its own missions: Kelompok (one proof for the kelompok) or Mandiri (the person's own).
  const items = useMemo(() => view.items.filter(item => (item.scope ?? "mandiri") === scope), [view.items, scope]);
  const shown = useMemo(() => sections(items), [items]);
  const selected = items.find(item => item.id === openId) ?? null;

  if (!view.migrated) return <ScreenContent><EmptyState icon={<Hourglass />} title={t("peserta.waiting.title")}>{t("misi.waiting")}</EmptyState></ScreenContent>;

  // Mode demo's sample missions have no scope, so the tab they leave empty gets a sample list of its own (rows only).
  const sampleList = items.length === 0 && view.sample ? (scope === "kelompok" ? SAMPLE_MISSIONS_KELOMPOK : SAMPLE_MISSIONS_MANDIRI) : null;
  const team = sampleList ? SAMPLE_POIN.team : view.group?.name ?? "";
  const doneCount = sampleList ? sampleList.filter(item => item.status === "done").length : shown.done.length;
  const points = scope === "kelompok"
    ? sampleList ? SAMPLE_POIN.kelompok + SAMPLE_POIN.mandiri : view.groupPoints?.total ?? shown.done.reduce((sum, item) => sum + item.points, 0)
    : sampleList ? SAMPLE_POIN.mine + SAMPLE_POIN.share : view.points;
  // The place only while the ranking is open (owner, 24 Dec 2026).
  const place = !view.leaderboardOpen ? null
    : scope === "kelompok" ? view.groupPlace && t("misi.page.groupPlace", { rank: num(view.groupPlace.rank), total: num(view.groupPlace.of) })
      : view.place && t("misi.page.place", { rank: num(view.place.rank), total: num(view.place.of) });
  const opensAt = sharedOpening(shown.todo);
  const tagged = view.taggedIn.filter(row => !untagged.has(row.photoId));

  return <ScreenContent className={css.page}>
    <ShellActions>
      {/* Two buttons with words leave no room for the title on a 320 px phone: beside Peringkat, Panduan is its icon. */}
      {view.leaderboardOpen
        ? <IconButton variant="tonal" icon={<CircleHelp />} label={t("misi.page.guideButton")} href={mainWamPath.pointGuide} />
        : <Button size="m" variant="secondary" icon={<CircleHelp />} href={mainWamPath.pointGuide}>{t("misi.page.guideButton")}</Button>}
      {view.leaderboardOpen && <Button size="m" variant="secondary" icon={<Trophy />} href={mainWamPath.missionRank} className={css.rankButton}><span className={css.rankLabel}>{t("misi.page.rankButton")}</span></Button>}
    </ShellActions>
    <Segmented<Scope> label={t("misi.page.kinds")} value={scope} onChange={setScope}
      options={[{ value: "kelompok", label: t("misi.page.kelompok") }, { value: "mandiri", label: t("misi.page.mandiri") }]} />

    <Link href={mainWamPath.pointHistory} className={css.points}>
      <span className={css.pointsHead}>
        <span>{scope === "kelompok" ? t("misi.page.teamPoints", { team }).replace(/\s+/g, " ").trim() : t("misi.page.yourPoints")}</span>
        <span className={css.pointsMore}>{t("misi.page.detail")}<ChevronRight aria-hidden /></span>
      </span>
      <b className={css.figure}>{num(points)}</b>
      {place && <span className={css.place}>{place}</span>}
      <ProgressBar thin value={doneCount} max={sampleList?.length ?? items.length} label={t("misi.page.progress")} valueText={t("misi.page.progressValue", { done: num(doneCount), total: num(sampleList?.length ?? items.length) })} />
    </Link>

    {sampleList
      ? <ul className={css.list}>{sampleList.map(item => <li key={item.id}>
        <MissionLine state={item.status === "locked" ? "soon" : item.status} title={item.title} points={item.points}
          sub={item.status === "rejected" ? t("misi.row.rejected") : item.status === "pending" || item.status === "done" ? "" : item.description} />
      </li>)}</ul>
      : !items.length
        ? <EmptyState icon={<Target />} title={t("misi.empty.title")}>{t("misi.empty.body")}</EmptyState>
        : <>
          <MissionGroup id="misi-todo" title={t("misi.section.todo")} items={shown.todo} onOpen={setOpenId} opensAt={opensAt} />
          <MissionGroup id="misi-waiting" title={t("misi.section.waiting")} items={shown.waiting} onOpen={setOpenId} />
          <MissionGroup id="misi-done" title={t("misi.section.done")} items={shown.done} onOpen={setOpenId} />
        </>}

    {(view.fromPhotos !== undefined || tagged.length > 0) && <List inset={16} label={t("misi.page.more")}>
      {view.fromPhotos !== undefined && <ListRow title={t("misi.from.title")} sub={t("misi.from.rowSub")} value={num(view.fromPhotos.length)} aria-haspopup="dialog" onClick={() => setExtra("photos")} />}
      {tagged.length > 0 && <ListRow title={t("misi.tagged.title")} value={num(tagged.length)} aria-haspopup="dialog" onClick={() => setExtra("tagged")} />}
    </List>}

    <Sheet open={extra === "photos"} onClose={() => setExtra(null)} title={t("misi.from.title")}><FromPhotos view={view} /></Sheet>
    <Sheet open={extra === "tagged"} onClose={() => setExtra(null)} title={t("misi.tagged.title")}>
      <TaggedList rows={tagged} sample={view.sample} onRemoved={photoId => setUntagged(current => new Set(current).add(photoId))} />
    </Sheet>
    {selected && <MissionSheet item={selected} index={items.indexOf(selected) + 1} total={items.length} onClose={() => setOpenId(null)} lang={lang} />}
  </ScreenContent>;
}

/** One list with its name and count; nothing at all when it is empty. `opensAt`: the opening time every row shares, said once here. */
function MissionGroup({ id, title, items, opensAt = null, onOpen }: { id: string; title: string; items: MissionItem[]; opensAt?: string | null; onOpen: (id: string) => void }) {
  const t = useT();
  const { lang } = useLang();
  if (!items.length) return null;
  return <section aria-labelledby={id} className={css.section}>
    <h2 id={id} className={css.sectionTitle}>{title} <span>{items.length}</span></h2>
    {opensAt && <p className={css.sectionNote}><Lock aria-hidden />{t("misi.sheet.soon", { when: whenOf(opensAt, lang) })}</p>}
    <ul className={css.list}>{items.map(item => <li key={item.id}><MissionRow item={item} openingSaid={opensAt !== null} onOpen={onOpen} /></li>)}</ul>
  </section>;
}

type RowState = "todo" | "soon" | "closed" | "rejected" | "pending" | "review" | "done";
const ROW_ICON = { todo: Circle, soon: Lock, closed: Lock, rejected: RotateCcw, pending: Hourglass, review: Hourglass, done: Check } as const;
const ROW_WORD = { todo: "misi.row.statusTodo", soon: "misi.row.soon", closed: "misi.row.closed", rejected: "misi.status.rejected", pending: "misi.row.pending", review: "misi.row.review", done: "misi.row.doneSr" } as const;

/** A mission in the list. What it asks is one sentence while it is still to do; a state that changes what to do takes that line. */
function MissionRow({ item, openingSaid, onOpen }: { item: MissionItem; openingSaid: boolean; onOpen: (id: string) => void }) {
  const t = useT();
  const { lang } = useLang();
  const state: RowState = item.status !== "todo" ? item.status : item.availability === "tutup" ? "closed" : item.availability === "belum" ? "soon" : "todo";
  const sub = state === "todo" || (state === "soon" && openingSaid) ? item.description
    : state === "soon" ? (item.opensAt ? t("misi.sheet.soon", { when: whenOf(item.opensAt, lang) }) : t("misi.row.soon"))
      : state === "closed" ? t("misi.row.closed")
        : state === "rejected" ? (canStart(item) ? t("misi.row.rejected") : t("misi.status.rejected"))
          : "";
  return <MissionLine state={state} title={item.title} sub={sub} points={item.points} onOpen={() => onOpen(item.id)} />;
}

/** The line itself: the state as an icon (with its word for a screen reader), the words, the points. Without `onOpen` it is not a button. */
function MissionLine({ state, title, sub, points, onOpen }: { state: RowState; title: string; sub: string; points: number; onOpen?: () => void }) {
  const t = useT();
  const num = useNum();
  const Icon = ROW_ICON[state];
  const body = <>
    <span className={css.mark}><Icon aria-hidden /><SrOnly>{t(ROW_WORD[state])}. </SrOnly></span>
    <span className={css.words}><b>{title}</b>{sub && <small>{sub}</small>}</span>
    <span className={css.worth}>+{num(points)}</span>
  </>;
  return onOpen
    ? <button type="button" className={css.line} data-state={state} onClick={onOpen}>{body}</button>
    : <div className={css.line} data-state={state}>{body}</div>;
}

/** The photos I am tagged in, each with "Lepas tag" (only the tagged person lifts a tag). */
function TaggedList({ rows, sample, onRemoved }: { rows: readonly TaggedIn[]; sample: boolean; onRemoved: (photoId: string) => void }) {
  const t = useT();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function remove(photoId: string) {
    if (sample) { onRemoved(photoId); return; }
    setBusy(photoId); setProblem(null);
    try { await misiRequest(mainWamApi.missionUntag(photoId), { method: "DELETE" }); onRemoved(photoId); }
    catch (error) { setProblem(errorText(error) || t("misi.tagged.failed")); }
    finally { setBusy(null); }
  }
  return <div className={css.section}>
    {problem && <Banner tone="error">{problem}</Banner>}
    {!rows.length && <p className={css.note} role="status">{t("misi.tagged.removed")}</p>}
    <ul className={css.rows}>
      {rows.map(row => <li key={row.photoId} className={css.taggedRow}>
        <span className={css.taggedText}>{row.missionTitle ? t("misi.tagged.item", { name: row.byName, mission: row.missionTitle }) : t("misi.tagged.itemMomen", { name: row.byName })}</span>
        <Button variant="secondary" size="m" loading={busy === row.photoId} onClick={() => void remove(row.photoId)}>{t("misi.tagged.remove")}</Button>
      </li>)}
    </ul>
  </div>;
}

/** The sheet of one mission: its description, the TNC (what earns the points), the state of my proof, and one button. */
function MissionSheet({ item, index, total, onClose, lang }: { item: MissionItem; index: number; total: number; onClose: () => void; lang: ReturnType<typeof useLang>["lang"] }) {
  const t = useT();
  const num = useNum();
  const rules = rulesOf(item, lang);
  const resendable = item.status === "rejected" && canResend("ditolak", item.attempts, item.maxAttempts);
  let action;
  if (item.status === "done") action = <Button block disabled icon={<CheckCircle2 />}>{t("misi.sheet.done")}</Button>;
  else if (item.status === "pending") action = <Button block disabled icon={<Hourglass />}>{t("misi.sheet.pending")}</Button>;
  else if (item.status === "review") action = <Button block disabled icon={<Hourglass />}>{t("misi.sheet.review")}</Button>;
  else if (item.status === "rejected" && !resendable) action = <Button block disabled>{t("misi.sheet.noResend")}</Button>;
  else if (item.availability === "tutup") action = <Button block disabled icon={<Lock />}>{t("misi.sheet.closed")}</Button>;
  else if (item.availability === "belum") action = <Button block disabled icon={<Lock />}>{t("misi.sheet.soon", { when: item.opensAt ? whenOf(item.opensAt, lang) : "" })}</Button>;
  else if (item.kind === "sesi") action = item.sessionId
    ? <Button block icon={<Target />} href={mainWamPath.session(item.sessionId)}>{t("misi.sheet.do")}</Button>
    : <Button block disabled>{t("misi.sheet.noSession")}</Button>;
  else if (canStart(item)) action = <Button block icon={<Camera />} href={mainWamPath.missionDo(item.id)}>{t(item.status === "rejected" ? "misi.sheet.resend" : "misi.sheet.do")}</Button>;
  // Like Detail sesi (prototipe .dsh): "Misi 1 dari 12" is the kicker beside the ✕; the title is drawn large in the body with the points at its right (hideTitle keeps it as the dialog's name).
  return <Sheet open onClose={onClose} title={item.title} hideTitle kicker={<Pill>{t("misi.sheet.kicker", { n: index, total })}</Pill>} footer={action}>
    <div className={css.sheetBody}>
      <div className={css.sheetHead}>
        <p className={css.sheetTitle} aria-hidden>{item.title}</p>
        <p className={css.sheetPoints}><b aria-hidden>+{num(item.points)}</b><span aria-hidden>{t("misi.page.points")}</span><SrOnly>{t("misi.sheet.points", { points: num(item.points) })}</SrOnly></p>
      </div>
      {item.description && <Text variant="body-long" color="2">{item.description}</Text>}
      {item.sentBy && item.status !== "todo" && <Text variant="caption" color="2">Dikirim {item.sentBy} untuk kelompokmu.</Text>}
      {item.status === "pending" && <Banner tone="info" title={t("misi.status.pending")}>{t("misi.sheet.pendingBody")}</Banner>}
      {item.status === "review" && <Banner tone="info" title={t("misi.status.review")}>{t("misi.sheet.reviewBody")}</Banner>}
      {item.status === "done" && <Banner tone="success" title={t("misi.status.approved", { points: num(item.points) })} />}
      {item.status === "rejected" && <Banner tone="error" title={t("misi.status.rejected")}>
        {item.rejectedNote ? `${t("misi.status.rejectedWhy", { why: item.rejectedNote })} ` : ""}
        {resendable ? t("misi.sheet.rejectedAgain") : t("misi.status.noResend")}
        {item.maxAttempts ? ` ${t("misi.status.tries", { n: item.attempts, max: item.maxAttempts })}` : ""}
      </Banner>}
      <EyebrowLabel as="h3">{t("misi.sheet.rules")}</EyebrowLabel>
      <ul className={css.rules}>
        {rules.map(rule => <li key={rule.title} className={css.rule}>
          <IconBox icon={<ReqIcon name={rule.icon} />} className={css.ruleIcon} />
          <span className={css.ruleText}><b>{rule.title}</b>{rule.note && <small>{rule.note}</small>}</span>
        </li>)}
      </ul>
      {item.kind === "foto" && <Text variant="caption" color="2">{t("misi.sheet.how")}</Text>}
    </div>
  </Sheet>;
}
