"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Camera, Compass, Flag, Gamepad2, Leaf, ListChecks, Lock, Megaphone, Mic, MonitorPlay, ShieldAlert, Sparkles, Target, UserRound, UsersRound, Vote } from "lucide-react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, ConfirmDialog, IconBox, type IconProp, List, ListRow, Pill, ProgressBar, SectionHeader, useToast } from "@/components/main-wam/ui";
import type { FieldView } from "@/lib/main-wam/access";
import type { FieldAction, FieldBoard, FieldGame, FieldItem, FieldReview } from "@/lib/main-wam/lapangan";
import type { AttentionItem } from "@/lib/main-wam/panitia/attention";
import { clock } from "@/lib/main-wam/panitia/format";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { useServerState } from "./api";
import { RankingSwitch } from "./RankingSwitch";
import css from "./field.module.css";

const GAME_ICON: Record<FieldGame, IconProp> = { "guess-the-spot": <Compass />, "night-bingo": <Gamepad2 />, karaoke: <Mic />, wahana: <Sparkles />, vote: <Vote /> };
const REVIEW_ICON: Record<FieldReview["key"], IconProp> = { momen: <Flag />, misi: <Target />, bingo: <Camera />, wahana: <Camera /> };

/** Another person's phone changes the board too, and the counts move while a game is open. */
const POLL_MS = 15_000;

const send = ({ call }: FieldAction) =>
  call.game === "guess-the-spot" ? mwRequest(mainWamApi.gtsControl, { method: "PUT", json: call.json })
    : mwRequest(call.game === "vote" ? mainWamApi.generalVoteControl : mainWamApi.karaokeControl, { method: "POST", json: call.json });

/** One game in front: how it stands, who joined, and its next step as the one big button. */
function GameCard({ item, busy, sample, onAct }: { item: FieldItem; busy: boolean; sample: boolean; onAct: (action: FieldAction) => void }) {
  // Mode demo's sample is not saved: the steps are tried on the control itself.
  const actions = sample ? [] : item.actions;
  const main = actions.find(action => action.kind === "maju");
  const others = actions.filter(action => action.kind === "lain");
  return <Card as="section" aria-label={item.title} className={css.game}>
    <div className={css.head}>
      <h3 className={css.title}>{item.title}</h3>
      {item.state === "terbuka" && <Pill tone="success" dot>Berjalan</Pill>}
    </div>
    <p className={css.status}>{item.status}</p>
    {item.opener && <p className={css.opener}><UserRound aria-hidden />{item.opener.name ? `Dibuka ${item.opener.name}${item.opener.at ? `, jam ${clock(item.opener.at)}` : ""}` : "Pembuka tidak tercatat"}</p>}
    {item.joined.map(row => <ProgressBar key={row.label} labelSize="subtitle" label={row.label} valueText={`${row.done} dari ${row.total}`} value={row.done} max={Math.max(1, row.total)} />)}
    {main && <Button block disabled={busy} onClick={() => onAct(main)}>{main.label}</Button>}
    {others.length > 0 && <div className={css.pair}>{others.map(action => <Button key={action.label} size="m" variant="secondary" disabled={busy} onClick={() => onAct(action)}>{action.label}</Button>)}</div>}
    <Button block size="m" variant={actions.length ? "text" : "secondary"} href={item.href}>{item.link}</Button>
  </Card>;
}

/**
 * The hub behind the fifth tab. Lapangan (every Navigator WAM): what is on now with its next step, the photos and
 * reports waiting, and every control. Monitoring (Panitia WAM) is the same board with who opened each game, plus the
 * tools only the panitia has. Several people hold it at once, so it reads itself again while it is on screen.
 */
export function FieldHub({ view, initial, missions = true, attention = [], rankingOpen }: {
  view: FieldView;
  initial: FieldBoard;
  /** Module Misi is on: its photos have a control. */
  missions?: boolean;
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
  const rest = board.items.filter(item => !item.front);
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
        {!front.length && <p className={css.quiet}>Tidak ada game yang berjalan sekarang. Game muncul di sini saat jadwalnya tiba.</p>}
      </section>

      <section className={css.section} aria-labelledby="mw-dicek">
        <SectionHeader title={<span id="mw-dicek">Perlu dicek</span>} />
        {board.reviews.length || attention.length ? <List>
          {board.reviews.map(item => <ListRow key={item.key} leading={<IconBox icon={REVIEW_ICON[item.key]} tone="warning" />} title={item.title} sub={`${item.count} menunggu`} href={item.href} />)}
          {attention.map(item => <ListRow key={item.key} leading={<IconBox icon={<Lock />} tone="warning" />} title={item.title} sub={item.sub} href={item.href} />)}
        </List> : <p className={css.quiet}>Tidak ada foto atau laporan yang menunggu.</p>}
      </section>

      <section className={css.section} aria-labelledby="mw-alat">
        <SectionHeader title={<span id="mw-alat">{front.length ? "Alat lain" : "Semua alat"}</span>} />
        <List>
          {rest.map(item => <ListRow key={item.key} leading={<IconBox icon={GAME_ICON[item.game]} tone="neutral" />} title={item.title} sub={item.status} href={item.href} />)}
          {missions && <ListRow leading={<IconBox icon={<Target />} tone="neutral" />} title="Foto misi" sub="Setujui atau tolak foto misi peserta" href={mainWamPath.gameControl("misi")} />}
          <ListRow leading={<IconBox icon={<ShieldAlert />} tone="neutral" />} title="Moderasi Momen" sub="Sembunyikan foto atau komentar yang dilaporkan" href={mainWamPath.moderation()} />
        </List>
      </section>

      {monitoring && <section className={css.section} aria-labelledby="mw-khusus">
        <SectionHeader title={<span id="mw-khusus">Khusus panitia</span>} />
        <List>
          <ListRow leading={<IconBox icon={<Megaphone />} tone="neutral" />} title="Pengumuman" sub="Kirim kabar ke HP peserta" href={mainWamPath.announce} />
          <ListRow leading={<IconBox icon={<CalendarClock />} tone="neutral" />} title="Rundown live" sub="Geser jam atau batalkan sesi" href={mainWamPath.rundownLive()} />
          <ListRow leading={<IconBox icon={<UsersRound />} tone="neutral" />} title="Kelompok" sub="Anggota dan koordinator" href={mainWamPath.groupsManage} />
          <ListRow leading={<IconBox icon={<ListChecks />} tone="neutral" />} title="Hasil pilihan" sub="Jawaban peserta dari pengumuman" href={mainWamPath.choicesManage} />
          <ListRow leading={<IconBox icon={<Leaf />} tone="neutral" />} title="Jejak karbon peserta" sub="Siapa yang sudah mengisi, dan bantu isi" href={mainWamPath.carbonManage} />
          <ListRow leading={<IconBox icon={<MonitorPlay />} tone="neutral" />} title="Lihat live di HP peserta" sub="Pilih game yang bisa ditonton peserta" href={mainWamPath.liveManage} />
        </List>
        {rankingOpen !== undefined && <RankingSwitch initial={rankingOpen} />}
      </section>}
    </ScreenContent>

    <ConfirmDialog open={!!asking} title={asking?.confirm?.title ?? ""} body={asking?.confirm?.body} confirmLabel={asking?.confirm?.confirmLabel ?? ""}
      onCancel={() => setAsking(null)} onConfirm={() => { if (asking) void act(asking); }} />
  </>;
}
