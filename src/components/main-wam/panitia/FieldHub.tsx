"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Camera, ChevronRight, Compass, FerrisWheel, FileUp, Flag, Gamepad2, ImageUp, Images, Leaf, ListChecks, ListPlus, Lock, LockKeyhole, MapPinCheck, Medal, Megaphone, Mic, MonitorPlay, ScanFace, Trophy, UserRound, UsersRound, Vote } from "lucide-react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, ConfirmDialog, IconBox, type IconProp, List, ListRow, Pill, SectionHeader, ShortcutGrid, ShortcutTile, useToast } from "@/components/main-wam/ui";
import type { FieldView } from "@/lib/main-wam/access";
import type { FieldAction, FieldBoard, FieldItem, FieldReview } from "@/lib/main-wam/lapangan";
import type { AttentionItem } from "@/lib/main-wam/panitia/attention";
import { clock } from "@/lib/main-wam/panitia/format";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { useServerState } from "./api";
import { RankingSwitch } from "./RankingSwitch";
import css from "./field.module.css";

type MenuTile = { key: string; label: string; icon: IconProp; href: string; review?: FieldReview["key"] };
/** Every control, one tap away, in the order of the Agenda (owner, 2 Jan 2027). The count is what waits for a person there. */
const MENU: MenuTile[] = [
  { key: "gts", label: "Games on Board", icon: <Compass />, href: mainWamPath.gameControl("gts") },
  { key: "karaoke", label: "Karaoke", icon: <Mic />, href: mainWamPath.gameControl("karaoke") },
  { key: "ai-lab", label: "AI Lab", icon: <FileUp />, href: mainWamPath.gameControl("ai-lab") },
  { key: "bingo", label: "BNS Bingo", icon: <Gamepad2 />, href: mainWamPath.gameControl("bingo"), review: "bingo" },
  { key: "olympics", label: EVENT_NAME, icon: <Medal />, href: mainWamPath.gameControl("olympics") },
  { key: "wahana", label: "Time Bank Race", icon: <FerrisWheel />, href: mainWamPath.gameControl("wahana"), review: "wahana" },
];
/** Used all through the event, without an hour of their own in the Agenda. */
const OTHER_MENU: MenuTile[] = [
  { key: "vote", label: "Vote", icon: <Vote />, href: mainWamPath.gameControl("vote") },
  { key: "misi", label: "Foto misi", icon: <Camera />, href: mainWamPath.gameControl("misi"), review: "misi" },
  { key: "galeri", label: "Unggah ke Galeri", icon: <ImageUp />, href: mainWamPath.teamGallery },
  { key: "moderasi", label: "Moderasi", icon: <Flag />, href: mainWamPath.moderation(), review: "momen" },
];
/** Monitoring only. */
const COMMITTEE_MENU: { label: string; icon: IconProp; href: string; needs?: "absen" | "klasemen" }[] = [
  { label: "Klasemen", icon: <Trophy />, href: mainWamPath.standings, needs: "klasemen" },
  { label: "Titik kumpul", icon: <MapPinCheck />, href: mainWamPath.gatherManage },
  { label: "Absen wajah", icon: <ScanFace />, href: mainWamPath.attendanceTablet(), needs: "absen" },
  { label: "Pengumuman", icon: <Megaphone />, href: mainWamPath.announce },
  { label: "Rundown live", icon: <CalendarClock />, href: mainWamPath.rundownLive() },
  { label: "Kelompok", icon: <UsersRound />, href: mainWamPath.groupsManage },
  { label: "Hasil pilihan", icon: <ListChecks />, href: mainWamPath.choicesManage },
  { label: "Nilai manual", icon: <ListPlus />, href: mainWamPath.manualPoints },
  { label: "Jejak karbon", icon: <Leaf />, href: mainWamPath.carbonManage },
  { label: "Kunci game", icon: <LockKeyhole />, href: mainWamPath.locksManage },
  { label: "Lihat live", icon: <MonitorPlay />, href: mainWamPath.liveManage },
];

/** Another person's phone changes the board too, and the counts move while a game is open. */
const POLL_MS = 15_000;

const send = ({ call }: FieldAction) =>
  call.game === "guess-the-spot" ? mwRequest(mainWamApi.gtsControl, { method: "PUT", json: call.json })
    : call.game === "night-bingo" ? mwRequest(mainWamApi.bingoReview, { method: "POST", json: call.json })
    : call.game === "ai-lab" ? mwRequest(mainWamApi.labControl, { method: "POST", json: call.json })
    : mwRequest(call.game === "vote" ? mainWamApi.generalVoteControl : mainWamApi.karaokeControl, { method: "POST", json: call.json });

/** One game in front, kept short: how it stands, who joined, and its next step. Its name opens the full control. */
function GameCard({ item, busy, sample, onAct }: { item: FieldItem; busy: boolean; sample: boolean; onAct: (action: FieldAction) => void }) {
  // Mode demo's sample is not saved: the steps are tried on the control itself.
  const actions = sample ? [] : item.actions;
  const main = actions.find(action => action.kind === "maju");
  const others = actions.filter(action => action.kind === "lain");
  return <Card as="section" aria-label={item.title} className={css.game}>
    <div className={css.words}>
      <div className={css.head}>
        <h3 className={css.title}><Link href={item.href}>{item.title}<ChevronRight aria-hidden /></Link></h3>
        {item.state === "terbuka" && <Pill tone="success" dot>Berjalan</Pill>}
      </div>
      <p className={css.status}>{item.status}</p>
      {item.joined.length > 0 && <p className={css.joined}>{item.joined.map(row => <span key={row.label}>{row.label} <strong>{`${row.done} dari ${row.total}`}</strong></span>)}</p>}
      {item.opener && <p className={css.opener}><UserRound aria-hidden />{item.opener.name ? `Dibuka ${item.opener.name}${item.opener.at ? `, jam ${clock(item.opener.at)}` : ""}` : "Pembuka tidak tercatat"}</p>}
    </div>
    {main && <Button block disabled={busy} onClick={() => onAct(main)}>{main.label}</Button>}
    {others.length > 0 && <div className={css.pair}>{others.map(action => <Button key={action.label} size="m" variant="secondary" disabled={busy} onClick={() => onAct(action)}>{action.label}</Button>)}</div>}
    {!actions.length && <Button block size="m" variant="secondary" href={item.href}>{item.link}</Button>}
  </Card>;
}

/**
 * The hub behind the fifth tab. Lapangan (every Navigator WAM): what is on now with its next step, then every
 * control as a menu that counts what waits (owner, 26 Dec 2026: the lists were too long). Monitoring (Panitia WAM) is the same board with who opened each game, plus the
 * tools only the panitia has. Several people hold it at once, so it reads itself again while it is on screen.
 */
export function FieldHub({ view, initial, missions = true, attendance = false, standings = true, attention = [], rankingOpen }: {
  view: FieldView;
  initial: FieldBoard;
  /** Module Misi is on: its photos have a control. */
  missions?: boolean;
  /** Module Absen is on: Monitoring can start a check-in. */
  attendance?: boolean;
  /** Off for an intern on Panitia WAM: the Klasemen page sends every Navigator WAM to Beranda. */
  standings?: boolean;
  /** Monitoring only. */
  attention?: AttentionItem[];
  rankingOpen?: boolean;
}) {
  const [board, setBoard] = useServerState(initial);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<FieldAction | null>(null);
  const [stale, setStale] = useState(false);
  const toast = useToast();
  const monitoring = view === "monitoring";

  useEffect(() => {
    if (busy) return;
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<FieldBoard>(mainWamApi.fieldBoard()).then(({ data }) => { if (live) { setBoard(data); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, POLL_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [busy, setBoard]);

  async function act(action: FieldAction) {
    setAsking(null);
    if (busy) return;
    setBusy(true);
    try {
      await send(action);
      toast.show({ text: action.done, tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    }
    // Also after a refusal: someone else may have been faster, and the board then shows it.
    try { setBoard((await mwRequest<FieldBoard>(mainWamApi.fieldBoard(true))).data); setStale(false); } catch { setStale(true); }
    setBusy(false);
  }

  const front = board.items.filter(item => item.front);
  const waiting = (key: FieldReview["key"]) => board.reviews.find(item => item.key === key)?.count;
  const { running, next } = board;
  return <>
    <ScreenContent>
      {stale && <Banner tone="offline" title="Sambungan terputus">Isi layar ini mungkin belum yang terbaru.</Banner>}
      {board.sample && <Banner tone="warning">Mode demo, data contoh. Buka detail game untuk mencoba tombolnya.</Banner>}
      {board.missing.length > 0 && <Banner tone="warning">{board.missing.join(", ")} belum dapat dibaca. Layar ini mencoba lagi sendiri.</Banner>}

      <section className={css.section} aria-labelledby="mw-sekarang">
        <SectionHeader title={<span id="mw-sekarang">Sekarang</span>} />
        {(running.length > 0 || next) && <div className={css.sessions}>
          {running.length ? running.map(session => <p key={session.id}><strong>{session.title}</strong><span>{[session.time, session.place].filter(Boolean).join(" · ")}</span></p>)
            : next && <p><strong>Berikutnya: {next.title}</strong><span>{[next.time, next.place].filter(Boolean).join(" · ")}</span></p>}
        </div>}
        {front.map(item => <GameCard key={item.key} item={item} busy={busy} sample={board.sample} onAct={action => (action.confirm ? setAsking(action) : void act(action))} />)}
        {!!board.recaps?.length && <List label="Rekap yang belum diumumkan">
          {board.recaps.map(item => <ListRow key={item.game} icon={<Images />} title={`${item.title} sudah selesai`} sub="Lihat hasilnya, lalu umumkan rekapnya" href={item.href} />)}
        </List>}
        {!front.length && <p className={css.quiet}>Belum ada game yang berjalan.</p>}
      </section>

      {[{ id: "mw-menu", title: "Menu", tiles: MENU }, { id: "mw-lainnya", title: "Lainnya", tiles: OTHER_MENU }].map(({ id, title, tiles }) =>
        <section key={id} className={css.section} aria-labelledby={id}>
          <SectionHeader title={<span id={id}>{title}</span>} />
          <ShortcutGrid label={title} className={css.menu}>
            {tiles.filter(tile => missions || tile.key !== "misi").map(tile =>
              <ShortcutTile key={tile.key} icon={tile.icon} label={tile.label} href={tile.href} badge={tile.review && waiting(tile.review)} />)}
          </ShortcutGrid>
        </section>)}

      {monitoring && <section className={css.section} aria-labelledby="mw-khusus">
        <SectionHeader title={<span id="mw-khusus">Khusus panitia</span>} />
        {attention.length > 0 && <List>
          {attention.map(item => <ListRow key={item.key} leading={<IconBox icon={<Lock />} tone="warning" />} title={item.title} sub={item.sub} href={item.href} />)}
        </List>}
        <ShortcutGrid label="Khusus panitia" className={css.menu}>
          {COMMITTEE_MENU.filter(tile => !tile.needs || (tile.needs === "absen" ? attendance : standings)).map(({ label, icon, href }) => <ShortcutTile key={href} label={label} icon={icon} href={href} />)}
        </ShortcutGrid>
        {rankingOpen !== undefined && <RankingSwitch initial={rankingOpen} />}
      </section>}
    </ScreenContent>

    <ConfirmDialog open={!!asking} title={asking?.confirm?.title ?? ""} body={asking?.confirm?.body} confirmLabel={asking?.confirm?.confirmLabel ?? ""}
      onCancel={() => setAsking(null)} onConfirm={() => { if (asking) void act(asking); }} />
  </>;
}
