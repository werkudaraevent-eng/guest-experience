"use client";

import { useState } from "react";
import { Tv } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import type { VoteBoard, VoteBoardSession, VoteControlInput, VoteStatus } from "@/lib/main-wam/vote";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest } from "../../peserta/request";
import css from "../game.module.css";

/** The session the TV tab shows: the open one, else the last closed one, else the first. */
const onScreen = (sessions: VoteBoardSession[]) =>
  sessions.find(v => v.status === "dibuka") ?? [...sessions].reverse().find(v => v.status === "selesai") ?? sessions[0] ?? null;

/** Kendali panitia Vote umum & pratinjau layar TV (jumlah suara & 3 juara tanpa nilai). */
export function VoteControlScreen({ initial }: { initial: VoteBoard }) {
  const [tab, setTab] = useState<"kendali" | "tv">("kendali");
  const [board, setBoard] = useState(initial);
  // Mode demo: the sample sessions change on this screen only.
  const [states, setStates] = useState<Record<string, VoteStatus>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  const statusOf = (v: VoteBoardSession) => states[v.id] ?? v.status;
  const anyOpen = board.sessions.some(v => statusOf(v) === "dibuka");
  const tv = onScreen(board.sessions);

  async function control(v: VoteBoardSession, action: VoteControlInput["action"]) {
    if (busy) return;
    const done = `${v.title} ${{ buka: "dibuka", tutup: "ditutup", tampilkan: "tampil di layar", sembunyikan: "disembunyikan dari layar" }[action]}`;
    const tone = action === "buka" || action === "tampilkan" ? "success" : "info";
    if (board.demo) {
      if (action === "tampilkan" || action === "sembunyikan") {
        setBoard(p => ({ ...p, sessions: p.sessions.map(s => ({ ...s, shown: s.id === v.id && action === "tampilkan" })) }));
        toast.show({ text: done, tone });
        return;
      }
      setStates(p => ({ ...p, [v.id]: action === "buka" ? "dibuka" : "selesai" }));
      toast.show({ text: done, tone });
      return;
    }
    setBusy(`${v.id}:${action}`);
    try {
      const { data } = await mwRequest<VoteBoard>(mainWamApi.generalVoteControl, { method: "POST", json: { id: v.id, action } });
      setBoard(data);
      toast.show({ text: done, tone });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      try { setBoard((await mwRequest<VoteBoard>(mainWamApi.generalVoteControl)).data); } catch { /* the board on screen stays */ }
    } finally { setBusy(null); }
  }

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
        ) : !board.sessions.length ? (
          <section className={css.card}>
            <h2 className={css.heading}>Belum ada sesi vote</h2>
            <p className={css.body}>{board.migrated ? "Sesi vote dibuat di Admin WAM, menu Game dan WLM." : "Vote menunggu pembaruan sistem. Hubungi tim CoE."}</p>
          </section>
        ) : (
          <div className={css.stack}>
            {board.sessions.map(v => {
              const st = statusOf(v);
              const winners = states[v.id] ? [] : v.winners;
              return (
                <section key={v.id} className={css.card}>
                  <div className={css.row}>
                    <h2 className={css.heading}>{v.title}</h2>
                    <Pill tone={st === "dibuka" ? "success" : st === "selesai" ? "neutral" : "warning"}>
                      {st === "dibuka" ? "Dibuka" : st === "selesai" ? "Selesai" : "Menunggu"}
                    </Pill>
                  </div>
                  <p className={css.body}>{v.voters} / {board.totalVoters} pemilih · Durasi {v.durationMin} menit</p>
                  {st === "selesai" && winners.length > 0 && (
                    <p className={css.body}>{winners.map((name, i) => `Juara ${i + 1}: ${name}`).join(" · ")}</p>
                  )}
                  <div className={css.rowWrap}>
                    <Button
                      size="m"
                      disabled={st === "dibuka" || anyOpen}
                      loading={busy === `${v.id}:buka`}
                      onClick={() => control(v, "buka")}
                    >
                      Buka
                    </Button>
                    <Button
                      size="m"
                      variant="secondary"
                      disabled={st !== "dibuka"}
                      loading={busy === `${v.id}:tutup`}
                      onClick={() => control(v, "tutup")}
                    >
                      Tutup
                    </Button>
                    {st === "selesai" && winners.length > 0 && (
                      <Button
                        size="m"
                        variant="secondary"
                        icon={<Tv />}
                        loading={busy === `${v.id}:tampilkan` || busy === `${v.id}:sembunyikan`}
                        onClick={() => control(v, v.shown ? "sembunyikan" : "tampilkan")}
                      >
                        {v.shown ? "Sembunyikan juara" : "Tampilkan juara di layar"}
                      </Button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </ScreenContent>
  );
}
