"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Pencil, Plus } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, Card, ConfirmDialog, GroupBadge, List, ListRow, Pill, ProgressBar, useToast } from "@/components/main-wam/ui";
import { criteriaText } from "@/lib/main-wam/penilaian";
import { judgesText, nextTurnOption, otherSide, VOTE_EXTRA_MINUTES, type VoteBoard, type VoteBoardOption, type VoteBoardSession, type VoteControlInput, type VoteSaveInput, type VoteStatus } from "@/lib/main-wam/vote";
import { editDraft, type VoteDraft } from "@/lib/main-wam/vote-draft";
import { openVoteQuestion } from "@/lib/main-wam/lapangan";
import { mainWamApi } from "@/lib/routes";
import { failText, MwRequestError, mwRequest } from "../../peserta/request";
import { clockText, useRemaining } from "./useRemaining";
import { VoteEditSheet } from "./VoteEditSheet";
import game from "../game.module.css";
import css from "./vote-control.module.css";

/** The counts move while a vote is open; otherwise only another panitia's phone changes something. */
const OPEN_POLL_MS = 5_000;
const IDLE_POLL_MS = 15_000;

const STATUS: Record<VoteStatus, { tone: "success" | "neutral" | "warning"; text: string }> = {
  dibuka: { tone: "success", text: "Dibuka" }, menunggu: { tone: "warning", text: "Belum dibuka" }, selesai: { tone: "neutral", text: "Selesai" },
};

/** How the session is judged, in one line. */
const howJudged = ({ settings, settings: { turns, criteria }, durationMin }: VoteBoardSession) =>
  [turns ? "Bergiliran" : `Sekaligus, ${durationMin} menit`, judgesText(settings), ...(settings.standings ? ["masuk Klasemen"] : []), ...(criteria.list.length ? [criteriaText(criteria)] : [])].join(" · ");

/** The vote in front: the open one, else the one picked, else the next one to open, else the last. */
const inFront = (sessions: VoteBoardSession[], picked: string | null) =>
  sessions.find(v => v.status === "dibuka") ?? sessions.find(v => v.id === picked) ?? sessions.find(v => v.status === "menunggu") ?? sessions.at(-1) ?? null;

type Action = VoteControlInput["action"];
type Question = { title: string; body: string; confirmLabel: string; action: Action; option?: VoteBoardOption };

/** Who judged so far, participants (or the COE jury) and the BOD jury apart; a side without a share is left out. `option`: only that one, without its own members, who never judge it. */
function Counts({ session, board, option }: { session: VoteBoardSession; board: VoteBoard; option?: VoteBoardOption }) {
  const { bodWeight } = session.settings;
  const others = otherSide(session.settings, board);
  const people = option ? option.voters - option.bod : session.voters;
  const jury = option ? option.bod : session.bod;
  const peopleOf = Math.max(people, others.total - (option?.ownVoters ?? 0));
  const juryOf = Math.max(jury, board.totalBod - (option?.ownBod ?? 0));
  return (
    <div className={css.counts}>
      {bodWeight !== 100 && <ProgressBar labelSize="subtitle" label={others.label} valueText={`${people} dari ${peopleOf}`} value={people} max={peopleOf} />}
      {bodWeight !== 0 && juryOf > 0 && <ProgressBar labelSize="subtitle" label="Juri BOD" valueText={`${jury} dari ${juryOf}`} value={jury} max={juryOf} />}
    </div>
  );
}

/**
 * Kendali Vote, for one hand on location: one vote in front with its counts in large, and the step that comes next as
 * the one main button at the bottom (Buka vote, Lanjut ke the next option, Tutup vote, Tampilkan juara). Closing,
 * showing the winners and leaving an option nobody judged ask first. Ubah and Vote baru work here too, also while
 * a vote is open. Several panitia can hold it at once: every phone follows.
 */
export function VoteControlScreen({ initial, first = null }: { initial: VoteBoard; /** The vote to put in front while none is open (its link came from elsewhere). */ first?: string | null }) {
  const [board, setBoard] = useState(initial);
  const [picked, setPicked] = useState<string | null>(first);
  const [busy, setBusy] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState<VoteDraft | null>(null);
  const [sheet, setSheet] = useState(false);
  const [stale, setStale] = useState(false);
  const toast = useToast();

  const vote = inFront(board.sessions, picked);
  const others = board.sessions.filter(v => v !== vote);
  const isOpen = vote?.status === "dibuka";
  const left = useRemaining(isOpen ? vote.closesAt : null);
  const timeUp = left === 0;

  const working = busy !== null;
  const follows = board.migrated && !board.demo;
  useEffect(() => {
    if (!follows || working) return;
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<VoteBoard>(mainWamApi.generalVoteControl).then(({ data }) => { if (live) { setBoard(data); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, isOpen ? OPEN_POLL_MS : IDLE_POLL_MS);
    // Back from a locked phone, or the countdown just ended: at once.
    const soon = timeUp ? window.setTimeout(read, 800) : undefined;
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); window.clearTimeout(soon); document.removeEventListener("visibilitychange", read); };
  }, [follows, isOpen, timeUp, working]);

  async function reread() {
    try { setBoard((await mwRequest<VoteBoard>(mainWamApi.generalVoteControl)).data); } catch { /* the board on screen stays */ }
  }

  async function act(v: VoteBoardSession, action: Action, option: VoteBoardOption | null = null) {
    if (busy) return;
    // The card itself changes; only more time is easy to miss.
    const said = () => { if (action === "tambah") toast.show({ text: `Waktu ditambah ${VOTE_EXTRA_MINUTES} menit`, tone: "success" }); };
    setPicked(v.id);
    if (board.demo) {
      // Mode demo: the sample sessions change on this screen only.
      setBoard(p => ({ ...p, sessions: p.sessions.map(s => (s.id !== v.id ? { ...s, shown: action === "tampilkan" ? false : s.shown } : {
        ...s,
        ...(action === "buka" ? { status: "dibuka" as const, winners: [], shown: false, closesAt: new Date(Date.now() + s.durationMin * 60_000).toISOString() } : {}),
        ...(action === "tutup" ? { status: "selesai" as const, winners: s.options.slice(0, 3).map(item => item.label) } : {}),
        ...(action === "tambah" && s.closesAt ? { closesAt: new Date(Date.parse(s.closesAt) + VOTE_EXTRA_MINUTES * 60_000).toISOString() } : {}),
        ...(action === "tampilkan" || action === "sembunyikan" ? { shown: action === "tampilkan" } : {}),
        ...(action === "giliran" ? { activeId: option?.id ?? null } : {}),
      })) }));
      said();
      return;
    }
    setBusy(action === "giliran" && !option ? "jeda" : action);
    try {
      const { data } = await mwRequest<VoteBoard>(mainWamApi.generalVoteControl, { method: "POST", json: { id: v.id, action, ...(action === "giliran" ? { optionId: option?.id ?? null } : {}) } });
      setBoard(data);
      setStale(false);
      said();
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      if (error instanceof MwRequestError && !error.offline) await reread();
    } finally { setBusy(null); }
  }

  async function save(input: VoteSaveInput) {
    if (busy) return;
    if (board.demo) { setSheet(false); toast.show({ text: "Mode demo: vote tidak disimpan", tone: "info" }); return; }
    setBusy("simpan");
    try {
      const { data } = await mwRequest<{ id: string; board: VoteBoard }>(mainWamApi.generalVoteControl, { method: "PUT", json: input });
      setBoard(data.board);
      setPicked(data.id);
      setSheet(false);
      toast.show({ text: "Vote disimpan", tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally { setBusy(null); }
  }

  const ask = (next: Question) => { setQuestion(next); setAsking(true); };
  const edit = (session: VoteBoardSession | null) => { setEditing(session && editDraft(session)); setSheet(true); };

  if (!board.migrated) {
    return <ScreenContent><Card as="section"><h2 className={css.title}>Vote belum bisa dipakai</h2><p className={css.how}>Vote menunggu pembaruan sistem. Hubungi tim CoE.</p></Card></ScreenContent>;
  }

  const turns = !!vote?.settings.turns;
  const now = isOpen && turns ? vote.options.find(option => option.id === vote.activeId) ?? null : null;
  const next = isOpen && turns ? nextTurnOption(vote.options, vote.activeId) : null;
  const judged = vote ? vote.voters + vote.bod : 0;

  /** Opens an option's turn; leaving one nobody judged asks first (a second tap on the same spot would skip it). */
  function turnTo(option: VoteBoardOption) {
    if (!vote) return;
    if (now && !now.voters) ask({ title: `Lewati ${now.label}?`, body: `Belum ada yang menilai ${now.label}. Gilirannya bisa dibuka lagi nanti.`, confirmLabel: `Lanjut ke ${option.label}`, action: "giliran", option });
    else void act(vote, "giliran", option);
  }

  function closing(v: VoteBoardSession) {
    const people = v.settings.bodWeight === 100 ? 0 : Math.max(0, otherSide(v.settings, board).total - v.voters);
    const waiting = v.settings.turns ? v.options.filter(option => !option.voters).map(option => option.label) : [];
    ask({
      title: `Tutup ${v.title}?`, confirmLabel: "Tutup vote", action: "tutup",
      body: waiting.length ? `Belum dinilai: ${waiting.join(", ")}.` : !v.settings.turns && people ? `${people} ${v.settings.coe ? "juri COE" : "peserta"} belum menilai. Sesudah ditutup, nilai tidak bisa dikirim lagi.` : "Sesudah ditutup, nilai tidak bisa dikirim lagi.",
    });
  }

  const button = (label: string, key: string, onClick: () => void, variant: "primary" | "secondary" = "primary") =>
    <Button block variant={variant} loading={busy === key} disabled={working && busy !== key} onClick={onClick}>{label}</Button>;

  function actions(v: VoteBoardSession) {
    if (v.status === "menunggu") return button("Buka vote", "buka", () => ask({ ...openVoteQuestion(v), action: "buka" }));
    if (v.status === "dibuka" && !turns) return <ActionRow>
      {v.closesAt && button(`Tambah ${VOTE_EXTRA_MINUTES} menit`, "tambah", () => void act(v, "tambah"), "secondary")}
      {button("Tutup vote", "tutup", () => closing(v))}
    </ActionRow>;
    if (v.status === "dibuka") return <>
      {next && button(`${now ? "Lanjut ke" : "Buka penilaian"} ${next.label}`, "giliran", () => turnTo(next))}
      <ActionRow>
        {now && button("Jeda", "jeda", () => void act(v, "giliran", null), "secondary")}
        {button("Tutup vote", "tutup", () => closing(v), next ? "secondary" : "primary")}
      </ActionRow>
    </>;
    const again = button("Buka lagi", "buka", () => (v.shown ? ask({ title: `Buka lagi ${v.title}?`, body: "Juara di layar TV disembunyikan dan nilai bisa diubah lagi.", confirmLabel: "Buka lagi", action: "buka" }) : void act(v, "buka")), "secondary");
    if (!v.winners.length) return again;
    return <>
      {v.shown ? button("Sembunyikan juara", "sembunyikan", () => void act(v, "sembunyikan"), "secondary")
        : button("Tampilkan juara di layar", "tampilkan", () => ask({ title: "Tampilkan juara sekarang?", body: "Tiga juara langsung terlihat di layar TV dan di HP yang membuka Lihat live.", confirmLabel: "Tampilkan juara", action: "tampilkan" }))}
      {again}
    </>;
  }

  return <>
    <ScreenContent>
      {stale && <Banner tone="offline" title="Sambungan terputus">Angka di layar ini mungkin belum yang terbaru.</Banner>}
      {vote ? (
        <Card as="section" aria-label={vote.title}>
          <div className={css.head}>
            <Pill tone={STATUS[vote.status].tone} dot={isOpen}>{STATUS[vote.status].text}</Pill>
            <Button size="m" variant="text" icon={<Pencil />} disabled={working} onClick={() => edit(vote)}>Ubah</Button>
          </div>
          <h2 className={css.title}>{vote.title}</h2>
          <p className={css.how}>{howJudged(vote)}</p>

          {isOpen && !turns && <>
            {vote.closesAt && <div className={`${css.time} ${left !== null && left <= 60 ? css.timeLow : ""}`}><span className={css.timeLabel}>Sisa waktu</span><span className={css.timeValue} role="timer">{left === null ? "" : clockText(left)}</span></div>}
            <Counts session={vote} board={board} />
          </>}
          {isOpen && turns && (
            <div className={css.now} aria-live="polite">
              <span className={css.nowLabel}>{now ? "Sedang dinilai" : judged ? "Penilaian dijeda" : "Belum ada yang dinilai"}</span>
              {now ? <>
                <h3 className={css.nowName}>{now.group !== null && <GroupBadge number={now.group} />}<span>{now.label}</span></h3>
                <Counts session={vote} board={board} option={now} />
              </> : <p className={css.how}>{next ? "Buka penilaian saat penampilan selesai." : "Semua sudah dinilai. Tutup vote untuk menghitung juaranya."}</p>}
            </div>
          )}
          {vote.status === "menunggu" && <p className={css.how}>{vote.options.length ? `${vote.options.length} pilihan: ${vote.options.map(option => option.label).join(", ")}` : "Belum ada pilihan. Tekan Ubah untuk mengisinya."}</p>}
          {vote.status === "selesai" && (vote.winners.length ? <>
            <ol className={css.winners} aria-label="Juara">{vote.winners.map((name, i) => <li key={name}><span className={css.place} aria-hidden>{i + 1}</span><span>{name}</span></li>)}</ol>
            <p className={css.how}>{vote.shown ? "Juara sedang tampil di layar TV." : "Hanya panitia yang melihat ini. Layar TV belum menampilkan juara."}</p>
          </> : <p className={css.how}>Ditutup tanpa suara.</p>)}
        </Card>
      ) : (
        <Card as="section"><h2 className={css.title}>Belum ada vote</h2><p className={css.how}>Buat vote pertama, lalu buka saat acaranya mulai.</p></Card>
      )}

      {isOpen && turns && (
        <Card as="section" aria-labelledby="vote-giliran">
          <h2 id="vote-giliran" className={css.sectionTitle}>Semua giliran</h2>
          <ul className={css.turns}>
            {vote.options.map(option => (
              <li key={option.id} className={css.turn}>
                <span className={css.turnWho}>
                  {option.group !== null && <GroupBadge number={option.group} size="s" />}
                  <span><span className={css.turnName}>{option.label}</span><span className={css.how}>{option.voters ? `${option.voters} sudah menilai` : "Belum dinilai"}</span></span>
                </span>
                {option.id === vote.activeId ? <Pill tone="success">Dibuka</Pill>
                  : <Button size="m" variant="secondary" disabled={working} aria-label={`${option.voters ? "Buka lagi" : "Nilai"} ${option.label}`} onClick={() => turnTo(option)}>{option.voters ? "Buka lagi" : "Nilai"}</Button>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className={css.section} aria-label="Vote lain">
        {others.length > 0 && <h2 className={css.sectionTitle}>Vote lain</h2>}
        {isOpen && others.length > 0 && <p className={css.how}>Tutup {vote.title} dulu untuk membuka vote lain.</p>}
        {others.length > 0 && <List inset={16} label="Vote lain">
          {others.map(v => <ListRow key={v.id} title={v.title} sub={howJudged(v)} trailing={<Pill tone={STATUS[v.status].tone}>{STATUS[v.status].text}</Pill>}
            chevron={false} disabled={working} spoken={isOpen ? "ubah" : "pilih"} onClick={() => (isOpen ? edit(v) : setPicked(v.id))} />)}
        </List>}
        <Button block variant="secondary" icon={<Plus />} disabled={working} onClick={() => edit(null)}>Vote baru</Button>
      </section>
    </ScreenContent>

    {vote && <ActionBar className={(isOpen && next) || (vote.status === "selesai" && vote.winners.length) ? game.barTall : game.bar}>{actions(vote)}</ActionBar>}

    <ConfirmDialog open={asking} title={question?.title ?? ""} body={question?.body} confirmLabel={question?.confirmLabel ?? ""} onCancel={() => setAsking(false)}
      onConfirm={() => { setAsking(false); if (vote && question) void act(vote, question.action, question.option ?? null); }} />
    <VoteEditSheet open={sheet} start={editing} editing={board.sessions.find(v => v.id === editing?.id) ?? null} sessions={board.sessions} teams={board.teams} flexible={board.flexible} saving={busy === "simpan"}
      onSave={input => void save(input)} onClose={() => setSheet(false)} />
  </>;
}

/** Two buttons side by side in the bar. */
const ActionRow = ({ children }: { children: ReactNode }) => <div className={css.actionRow}>{children}</div>;
