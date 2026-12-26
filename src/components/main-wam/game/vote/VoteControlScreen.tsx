"use client";

import { useEffect, useState } from "react";
import { Tv } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, GroupBadge, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import { criteriaText, sidesText } from "@/lib/main-wam/penilaian";
import { nextTurnOption, type VoteBoard, type VoteBoardOption, type VoteBoardSession, type VoteControlInput } from "@/lib/main-wam/vote";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest } from "../../peserta/request";
import css from "../game.module.css";

const BOARD_POLL_MS = 8_000;

/** The session the TV tab shows: the open one, else the last closed one, else the first. */
const onScreen = (sessions: VoteBoardSession[]) =>
  sessions.find(v => v.status === "dibuka") ?? [...sessions].reverse().find(v => v.status === "selesai") ?? sessions[0] ?? null;

/** How the session is judged, in one line. */
const howJudged = ({ settings: { turns, bodWeight, criteria }, durationMin }: VoteBoardSession) =>
  [turns ? "Bergiliran" : `Sekaligus, ${durationMin} menit`, sidesText(bodWeight), ...(criteria.list.length ? [criteriaText(criteria)] : [])].join(" · ");

type Act = (session: VoteBoardSession, action: VoteControlInput["action"], option?: VoteBoardOption | null) => void;

/** A session judged in turns while it is open: which option is judged now, and one button for the next. */
function Turns({ session, jurors, busy, act }: { session: VoteBoardSession; jurors: number; busy: string | null; act: Act }) {
  const now = session.options.find(option => option.id === session.activeId) ?? null;
  const next = nextTurnOption(session.options, session.activeId);
  const key = (option: VoteBoardOption | null) => `${session.id}:giliran:${option?.id ?? ""}`;
  return (
    <>
      <div className={css.nowJudged} aria-live="polite">
        <span className={css.kicker}>{now ? "Sedang dinilai" : session.options.some(option => option.voters) ? "Penilaian dijeda" : "Belum ada yang dinilai"}</span>
        {now ? (
          <>
            <div className={css.optionHead}>
              {now.group !== null && <GroupBadge number={now.group} />}
              <h3 className={css.heading}>{now.label}</h3>
            </div>
            <p className={css.body}><b>{now.voters - now.bod}</b> peserta{jurors > 0 && <> · <b>{now.bod}</b> dari {jurors} BOD</>} sudah menilai</p>
          </>
        ) : <p className={css.body}>{next ? "Buka penilaian saat penampilan selesai." : "Semua sudah dinilai. Tutup vote untuk menghitung juaranya."}</p>}
      </div>
      {next && <Button block loading={busy === key(next)} disabled={!!busy} onClick={() => act(session, "giliran", next)}>{now ? "Lanjut ke" : "Buka penilaian"} {next.label}</Button>}
      {now && <Button block variant="secondary" loading={busy === key(null)} disabled={!!busy} onClick={() => act(session, "giliran", null)}>Jeda penilaian</Button>}
      <ul className={css.turnList} aria-label="Semua giliran">
        {session.options.map(option => (
          <li key={option.id} className={css.row}>
            <div className={css.optionHead}>
              {option.group !== null && <GroupBadge number={option.group} />}
              <div><b>{option.label}</b><p className={css.body}>{option.voters ? `${option.voters} suara` : "Belum dinilai"}</p></div>
            </div>
            {option.id === session.activeId ? <Pill tone="success">Dibuka</Pill>
              : <Button size="m" variant="secondary" loading={busy === key(option) && option.id !== next?.id} disabled={!!busy} aria-label={`Nilai ${option.label}`} onClick={() => act(session, "giliran", option)}>{option.voters ? "Buka lagi" : "Nilai"}</Button>}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Kendali panitia Vote & pratinjau layar TV (jumlah suara & 3 juara tanpa nilai). */
export function VoteControlScreen({ initial }: { initial: VoteBoard }) {
  const [tab, setTab] = useState<"kendali" | "tv">("kendali");
  const [board, setBoard] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  const open = board.sessions.find(v => v.status === "dibuka") ?? null;
  const tv = onScreen(board.sessions);
  // The open one first: that is the one being worked with.
  const sessions = open ? [open, ...board.sessions.filter(v => v !== open)] : board.sessions;

  // The counts move while a vote is open.
  const openId = board.demo ? null : open?.id ?? null;
  const working = busy !== null;
  useEffect(() => {
    if (!openId || working) return;
    let live = true;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      mwRequest<VoteBoard>(mainWamApi.generalVoteControl).then(({ data }) => { if (live) setBoard(data); }).catch(() => undefined);
    }, BOARD_POLL_MS);
    return () => { live = false; window.clearInterval(timer); };
  }, [openId, working]);

  const act: Act = async (v, action, option = null) => {
    if (busy) return;
    const done = action === "giliran" ? (option ? `Penilaian ${option.label} dibuka` : "Penilaian dijeda")
      : `${v.title} ${{ buka: "dibuka", tutup: "ditutup", tampilkan: "tampil di layar", sembunyikan: "disembunyikan dari layar" }[action]}`;
    const tone = action === "buka" || action === "tampilkan" || option ? "success" : "info";
    if (board.demo) {
      // Mode demo: the sample sessions change on this screen only.
      setBoard(p => ({ ...p, sessions: p.sessions.map(s => (action === "tampilkan" || action === "sembunyikan" ? { ...s, shown: s.id === v.id && action === "tampilkan" }
        : s.id !== v.id ? s : action === "giliran" ? { ...s, activeId: option?.id ?? null } : { ...s, status: action === "buka" ? "dibuka" : "selesai", winners: [], activeId: null })) }));
      toast.show({ text: done, tone });
      return;
    }
    setBusy(`${v.id}:${action}${action === "giliran" ? `:${option?.id ?? ""}` : ""}`);
    try {
      const { data } = await mwRequest<VoteBoard>(mainWamApi.generalVoteControl, { method: "POST", json: { id: v.id, action, ...(action === "giliran" ? { optionId: option?.id ?? null } : {}) } });
      setBoard(data);
      toast.show({ text: done, tone });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      try { setBoard((await mwRequest<VoteBoard>(mainWamApi.generalVoteControl)).data); } catch { /* the board on screen stays */ }
    } finally { setBusy(null); }
  };

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Segmented<"kendali" | "tv">
          label="Tab Vote"
          value={tab}
          onChange={setTab}
          options={[
            { value: "kendali", label: "Kendali" },
            { value: "tv", label: "Layar TV" },
          ]}
        />
        {tab === "tv" ? (
          <div className={css.stage16x9}>
            <span className={css.kickerDark}>VOTE · {(tv?.title ?? "Belum ada vote").toUpperCase()}</span>
            <p className={css.stageVotes}>{tv?.voters ?? 0} / {board.totalVoters}</p>
            <p className={css.bodyDark}>Tiga juara diumumkan tanpa menampilkan angka nilai</p>
          </div>
        ) : !sessions.length ? (
          <section className={css.card}>
            <h2 className={css.heading}>Belum ada sesi vote</h2>
            <p className={css.body}>{board.migrated ? "Sesi vote dibuat di Admin WAM, menu Game dan WLM." : "Vote menunggu pembaruan sistem. Hubungi tim CoE."}</p>
          </section>
        ) : (
          <div className={css.stack}>
            {sessions.map(v => {
              const { bodWeight, turns } = v.settings;
              const counts = [bodWeight !== 100 && `Peserta ${v.voters} / ${board.totalVoters}`, bodWeight !== 0 && `BOD ${v.bod} / ${board.totalBod}`].filter(Boolean).join(" · ");
              return (
                <section key={v.id} className={css.card}>
                  <div className={css.row}>
                    <h2 className={css.heading}>{v.title}</h2>
                    <Pill tone={v.status === "dibuka" ? "success" : v.status === "selesai" ? "neutral" : "warning"}>
                      {v.status === "dibuka" ? "Dibuka" : v.status === "selesai" ? "Selesai" : "Menunggu"}
                    </Pill>
                  </div>
                  <p className={css.body}>{howJudged(v)}</p>
                  {v.status !== "menunggu" && <p className={css.body}><b>{counts}</b></p>}
                  {v.status === "dibuka" && turns && <Turns session={v} jurors={bodWeight === 0 ? 0 : board.totalBod} busy={busy} act={act} />}
                  {v.status === "selesai" && v.winners.length > 0 && (
                    <p className={css.body}>{v.winners.map((name, i) => `Juara ${i + 1}: ${name}`).join(" · ")}</p>
                  )}
                  <div className={css.rowWrap}>
                    {v.status === "dibuka" ? (
                      <Button size="m" variant="secondary" loading={busy === `${v.id}:tutup`} disabled={!!busy} onClick={() => act(v, "tutup")}>Tutup vote</Button>
                    ) : (
                      <Button size="m" variant={v.status === "selesai" ? "secondary" : "primary"} loading={busy === `${v.id}:buka`} disabled={!!open || !!busy} onClick={() => act(v, "buka")}>{v.status === "selesai" ? "Buka lagi" : "Buka vote"}</Button>
                    )}
                    {v.status === "selesai" && v.winners.length > 0 && (
                      <Button
                        size="m"
                        variant={v.shown ? "secondary" : "primary"}
                        icon={<Tv />}
                        loading={busy === `${v.id}:tampilkan` || busy === `${v.id}:sembunyikan`}
                        onClick={() => act(v, v.shown ? "sembunyikan" : "tampilkan")}
                      >
                        {v.shown ? "Sembunyikan juara" : "Tampilkan juara di layar"}
                      </Button>
                    )}
                  </div>
                </section>
              );
            })}
            {open && sessions.length > 1 && <p className={css.body}>Tutup {open.title} dulu untuk membuka vote lain.</p>}
          </div>
        )}
      </div>
    </ScreenContent>
  );
}
