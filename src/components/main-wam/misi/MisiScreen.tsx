"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Camera, Check, CheckCircle2, ChevronRight, Hourglass, ListFilter, Lock, Tag, Target } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent, ShellActions } from "@/components/main-wam/shell";
import { Banner, Button, EmptyState, EyebrowLabel, GroupBadge, IconBox, List, ListRow, Pill, Segmented, Sheet, SrOnly, Text } from "@/components/main-wam/ui";
import { Trophy } from "lucide-react";
import { SAMPLE_MISSIONS_KELOMPOK, SAMPLE_MISSIONS_MANDIRI } from "@/lib/main-wam/sample-v2";
import { canStart, MISSION_FILTERS, rulesOf, sections, whenOf, type MisiView, type MissionFilter, type MissionItem, type MissionSort } from "@/lib/main-wam/misi/missions";
import { canResend } from "@/lib/main-wam/misi/verify";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { errorText, misiRequest } from "./request";
import { FromPhotos } from "./FromPhotos";
import { kindIcon, ReqChips, ReqIcon, useNum } from "./MisiParts";
import { HistoryAction, KelompokPoin, MandiriPoin, SAMPLE_POIN } from "./PoinRincian";
import css from "./misi.module.css";

const RING = 226; // 2π × 36, the ring's circumference

/** The ring of the hero: n of m missions done. */
function Ring({ done, total }: { done: number; total: number }) {
  const t = useT();
  const share = total > 0 ? Math.min(1, done / total) : 0;
  return <div className={css.ring} role="img" aria-label={t("misi.page.ringLabel", { done, total })}>
    <svg width="86" height="86" viewBox="0 0 86 86" aria-hidden>
      <circle className={css.ringTrack} cx="43" cy="43" r="36" />
      <circle className={css.ringFill} cx="43" cy="43" r="36" strokeDasharray={RING} strokeDashoffset={RING - RING * share} />
    </svg>
    <span className={css.ringText} aria-hidden><b>{done}/{total}</b><small>{t("misi.page.ringUnit")}</small></span>
  </div>;
}

/** A section's label: the name in ink, the count after "·" muted (the prototype's .cap with a bold name). */
function SectionTitle({ id, text }: { id: string; text: string }) {
  const at = text.indexOf(" · ");
  return <h2 id={id} className={css.secTitle}>{at < 0 ? <b>{text}</b> : <><b>{text.slice(0, at)}</b>{text.slice(at)}</>}</h2>;
}

/**
 * Halaman Misi (prototipe SC.misi): points as a big figure with the place and a ring of missions done,
 * the filter (Semua, Belum, Berhasil) and the order of points, and the missions: still to do on top as
 * gold-edged cards, done below as quiet rows. A mission opens a sheet with its description and what
 * earns the points, and one button, "Kerjakan misi". The camera is its own page, never inside the
 * sheet. The Peringkat button sits at the end of the top bar.
 */
export function MisiScreen({ view, initialOpen = null }: { view: MisiView; /** Dev preview only: a mission whose sheet is open from the start. */ initialOpen?: string | null }) {
  const t = useT();
  const { lang } = useLang();
  const num = useNum();
  const [filter, setFilter] = useState<MissionFilter>("all");
  const [sort, setSort] = useState<MissionSort>("desc");
  const [sortOpen, setSortOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(initialOpen);
  // Opens on Kelompok, unless there are only the person's own missions (an older list, before the scopes).
  const [scope, setScope] = useState<"kelompok" | "mandiri">(() => view.items.length > 0 && !view.items.some(item => item.scope === "kelompok") ? "mandiri" : "kelompok");
  // Each tab holds its own missions: Kelompok (one proof for the kelompok) or Mandiri (the person's own).
  const items = useMemo(() => view.items.filter(item => (item.scope ?? "mandiri") === scope), [view.items, scope]);
  const shown = useMemo(() => sections(items, filter, sort), [items, filter, sort]);
  const doneItems = items.filter(item => item.status === "done");
  const todoCount = items.length - doneItems.length;
  const counts: Record<MissionFilter, number> = { all: items.length, todo: todoCount, done: doneItems.length };
  const tabPoints = doneItems.reduce((sum, item) => sum + item.points, 0);
  const selected = items.find(item => item.id === openId) ?? null;

  if (!view.migrated) return <ScreenContent><EmptyState icon={<Hourglass />} title={t("peserta.waiting.title")}>{t("misi.waiting")}</EmptyState></ScreenContent>;

  const sampleList = scope === "kelompok" ? SAMPLE_MISSIONS_KELOMPOK : SAMPLE_MISSIONS_MANDIRI;
  const useSampleTabs = items.length === 0 && view.sample;
  const group = view.group ?? null;

  return <ScreenContent className={css.page}>
    <ShellActions>
      <HistoryAction />
      {view.leaderboardOpen && <Button size="m" variant="secondary" icon={<Trophy />} href={mainWamPath.missionRank}>{t("misi.page.rankButton")}</Button>}
    </ShellActions>
    <Segmented<"kelompok" | "mandiri">
      label="Jenis misi"
      value={scope}
      onChange={setScope}
      options={[
        { value: "kelompok", label: "Kelompok" },
        { value: "mandiri", label: "Mandiri" },
      ]}
    />
    <section className={css.hero}>
      <div className={css.heroText}>
        <EyebrowLabel tone="gold">{scope === "kelompok" ? "MISI KELOMPOK" : "MISI MANDIRI"}</EyebrowLabel>
        <p className={css.bigPoints}><span className={css.bigNumber}>{num(useSampleTabs ? (scope === "kelompok" ? SAMPLE_POIN.kelompok + SAMPLE_POIN.mandiri : SAMPLE_POIN.mine + SAMPLE_POIN.share) : scope === "kelompok" ? (view.groupPoints?.total ?? tabPoints) : view.points)}</span><span className={css.bigUnit}>{t("misi.page.points")}</span></p>
        <p className={css.place}>
          {view.leaderboardOpen && (scope === "kelompok" ? view.groupPlace : view.place)
            ? scope === "kelompok"
              ? t("misi.page.groupPlace", { rank: num(view.groupPlace!.rank), total: num(view.groupPlace!.of) })
              : t("misi.page.place", { rank: num(view.place!.rank), total: num(view.place!.of) })
            : <><Lock aria-hidden />Peringkat dibuka di Award Night, Hari 3 pukul 18.00</>}
        </p>
      </div>
      {scope === "kelompok" && (useSampleTabs ? <GroupBadge number={1} size="l" label="Kelompok 1 OPUS" /> : group ? <GroupBadge number={group.number} size="l" label={`Kelompok ${group.number} ${group.name}`} /> : null)}
      <Ring done={useSampleTabs ? (scope === "kelompok" ? 4 : 3) : doneItems.length} total={useSampleTabs ? (scope === "kelompok" ? 13 : 6) : items.length} />
    </section>

    {/* How the points are made (prototipe layar A dan B), with the way to the history of every point. */}
    {scope === "kelompok" ? <KelompokPoin view={view} sample={useSampleTabs} /> : <MandiriPoin view={view} sample={useSampleTabs} />}

    {useSampleTabs ? (
      <ul className={css.rows}>
        {sampleList.map(m => (
          <li key={m.id}>
            <div className={css.mrow} data-state={m.status}>
              <IconBox icon={m.status === "done" ? <Check /> : m.status === "locked" ? <Lock /> : <Camera />} className={css.mIcon} />
              <span className={css.mText}><b>{m.title}</b></span>
              <span className={css.rowPoints}>+{num(m.points)}</span>
              <span className={css.mMore}>
                <span className={css.mDesc}>{m.description}</span>
                <span className={css.mStatus}>
                  <Pill tone={m.status === "done" ? "success" : m.status === "pending" ? "warning" : m.status === "rejected" ? "error" : "neutral"}>
                    {m.status === "done" ? "Selesai" : m.status === "pending" ? "Menunggu" : m.status === "rejected" ? "Perlu ulang" : m.status === "locked" ? "Terkunci" : "Belum"}
                  </Pill>
                </span>
              </span>
            </div>
          </li>
        ))}
      </ul>
    ) : !items.length
      ? <EmptyState icon={<Target />} title={t("misi.empty.title")}>{t("misi.empty.body")}</EmptyState>
      : <>
        <div role="group" aria-label={t("misi.filter.label")} className={css.chipBar}>
          {MISSION_FILTERS.map(key => <button key={key} type="button" aria-pressed={filter === key} className={css.fchip} onClick={() => setFilter(key)}>{t(`misi.filter.${key}` as const)} <b>{counts[key]}</b></button>)}
          <button type="button" className={css.sortBtn} aria-haspopup="dialog" aria-expanded={sortOpen} data-active={sort !== "desc" ? "" : undefined} onClick={() => setSortOpen(true)}>
            <SrOnly>{t("misi.sort.title")}: {sort === "desc" ? t("misi.sort.buttonHigh") : t("misi.sort.buttonLow")}</SrOnly><ListFilter aria-hidden /><span aria-hidden>{t("misi.page.points").replace(/^./, c => c.toUpperCase())} {sort === "desc" ? "▼" : "▲"}</span>
          </button>
        </div>

        <MissionGroup id="misi-todo" title={t("misi.section.todo", { n: shown.todo.length })} items={shown.todo} onOpen={setOpenId}
          note={shown.todo.length > 0 ? <span className={css.avail}>{t("misi.section.todoAvailable", { points: num(shown.todo.filter(item => item.availability !== "tutup").reduce((sum, item) => sum + item.points, 0)) })}</span> : null} />
        <MissionGroup id="misi-waiting" title={t("misi.section.waiting", { n: shown.waiting.length })} items={shown.waiting} onOpen={setOpenId} />
        <MissionGroup id="misi-done" title={t("misi.section.done", { n: shown.done.length })} items={shown.done} onOpen={setOpenId}
          note={shown.done.length > 0 ? <span className={css.earned}>{t("misi.section.doneEarned", { points: num(shown.done.reduce((sum, item) => sum + item.points, 0)) })}</span> : null} />

        {!shown.todo.length && !shown.waiting.length && !shown.done.length && <p className={css.emptyFilter}>{t("misi.emptyFilter")}</p>}
      </>}

    {view.fromPhotos !== undefined && <FromPhotos view={view} />}

    {view.taggedIn.length > 0 && <TaggedList view={view} />}

    <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title={t("misi.sort.title")}>
      <List plain>
        {(["desc", "asc"] as const).map(key => <ListRow key={key} title={t(key === "desc" ? "misi.sort.high" : "misi.sort.low")} aria-pressed={sort === key}
          trailing={sort === key ? <Check aria-hidden /> : undefined} chevron={false} onClick={() => { setSort(key); setSortOpen(false); }} />)}
      </List>
    </Sheet>
    {selected && <MissionSheet item={selected} index={items.indexOf(selected) + 1} total={items.length} onClose={() => setOpenId(null)} lang={lang} />}
  </ScreenContent>;
}

/** One group of the list ("Belum", "Menunggu", "Selesai") with its count; nothing at all when it is empty. */
function MissionGroup({ id, title, items, note, onOpen }: { id: string; title: string; items: MissionItem[]; note?: ReactNode; onOpen: (id: string) => void }) {
  if (!items.length) return null;
  return <section aria-labelledby={id} className={css.section}>
    <div className={css.sectionHead}>
      <SectionTitle id={id} text={title} />
      {note}
    </div>
    <ul className={css.rows}>{items.map(item => <li key={item.id}><MissionRow item={item} onOpen={onOpen} /></li>)}</ul>
  </section>;
}

/**
 * One mission of the list, the same card for every group: the title and the points, a short line, the
 * status, the three most important rules and "+N" for the rest. It only opens the sheet (the rules in
 * full, the status and the button are there); the list never goes to another page for a detail.
 */
function MissionRow({ item, onOpen }: { item: MissionItem; onOpen: (id: string) => void }) {
  const t = useT();
  const num = useNum();
  const status = item.status === "done" ? <Pill tone="success">{t("misi.row.doneSr")}</Pill>
    : item.status === "pending" ? <Pill tone="warning">{t("misi.row.pending")}</Pill>
    : item.status === "review" ? <Pill tone="warning">{t("misi.row.review")}</Pill>
    : item.status === "rejected" ? <Pill tone="error">{canStart(item) ? t("misi.row.rejected") : t("misi.status.rejected")}</Pill>
    : item.availability === "tutup" ? <Pill>{t("misi.row.closed")}</Pill>
    : item.availability === "belum" ? <Pill>{t("misi.row.soon")}</Pill>
    : <Pill>{t("misi.row.statusTodo")}</Pill>;
  return <button type="button" className={css.mrow} data-state={item.status} onClick={() => onOpen(item.id)}>
    <IconBox icon={item.status === "done" ? <Check /> : kindIcon(item.kind)} className={css.mIcon} />
    <span className={css.mText}><b>{item.title}</b></span>
    <span className={css.rowPoints}>+{num(item.points)}<ChevronRight aria-hidden /></span>
    <span className={css.mMore}>
      {item.description && <span className={css.mDesc}>{item.description}</span>}
      <span className={css.mStatus}>{status}</span>
      <ReqChips item={item} max={3} />
    </span>
  </button>;
}

/** The photos I am tagged in, each with "Lepas tag" (only the tagged person lifts a tag). */
function TaggedList({ view }: { view: MisiView }) {
  const t = useT();
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function remove(photoId: string) {
    if (view.sample) { setGone(current => new Set(current).add(photoId)); return; }
    setBusy(photoId); setProblem(null);
    try { await misiRequest(mainWamApi.missionUntag(photoId), { method: "DELETE" }); setGone(current => new Set(current).add(photoId)); }
    catch (error) { setProblem(errorText(error) || t("misi.tagged.failed")); }
    finally { setBusy(null); }
  }
  const rows = view.taggedIn.filter(row => !gone.has(row.photoId));
  if (!rows.length && !gone.size) return null;
  return <section aria-labelledby="misi-tagged" className={css.section}>
    <div className={css.sectionHead}><SectionTitle id="misi-tagged" text={t("misi.tagged.title")} /></div>
    {problem && <Banner tone="error">{problem}</Banner>}
    {!rows.length && <p className={css.emptyFilter}>{t("misi.tagged.removed")}</p>}
    <ul className={css.rows}>
      {rows.map(row => <li key={row.photoId} className={css.taggedRow}>
        <IconBox icon={<Tag />} className={css.mIcon} />
        <span className={css.taggedText}>{row.missionTitle ? t("misi.tagged.item", { name: row.byName, mission: row.missionTitle }) : t("misi.tagged.itemMomen", { name: row.byName })}</span>
        <Button variant="secondary" size="m" loading={busy === row.photoId} onClick={() => void remove(row.photoId)}>{t("misi.tagged.remove")}</Button>
      </li>)}
    </ul>
  </section>;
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
