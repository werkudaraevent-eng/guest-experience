"use client";

import { useState } from "react";
import { Lock, Play } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, Pill, useToast } from "@/components/main-wam/ui";
import { sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import { RankingSwitch } from "./RankingSwitch";
import css from "../game/game.module.css";

const STAGES = [
  "Juara Guess the Spot",
  "Juara Karaoke Battle",
  "Juara Night Bingo",
  "Juara Wahana Jatim Park 1",
  "Grand Reveal 6 kelompok",
] as const;

export function AwardNightControlScreen({ rankingOpen = false, groups }: { rankingOpen?: boolean; groups: GroupStanding[] }) {
  const [locked, setLocked] = useState(false);
  const [stage, setStage] = useState(0);
  const [confirmStage, setConfirmStage] = useState<number | null>(null);
  const toast = useToast();
  const sorted = sortStandings(groups);

  return (
    <ScreenContent>
      <div className={css.stack}>
        <RankingSwitch initial={rankingOpen} />
        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Finalisasi skor</h2>
            <Pill tone={locked ? "success" : "warning"}>{locked ? "Terkunci" : "Belum dikunci"}</Pill>
          </div>
          <p className={css.body}>Kunci skor final sebelum Award Night pukul 18.00. Kirim poin ke WLM hanya tersedia di Admin desktop.</p>
          <Button block variant={locked ? "secondary" : "primary"} icon={<Lock />} disabled={locked} onClick={() => { setLocked(true); toast.show({ text: "Skor final dikunci", tone: "success" }); }}>
            {locked ? "Skor final sudah dikunci" : "Kunci skor final"}
          </Button>
        </section>

        <section className={css.stage16x9}>
          <span className={css.kickerDark}>LAYAR BESAR AWARD NIGHT</span>
          <p className={css.stageBig}>{stage === 0 ? "Menunggu pembukaan tahap 1" : STAGES[stage - 1]}</p>
          {stage === 5 && sorted[0] && <p className={css.bodyDark}>Juara 1: {sorted[0].name} ({standingTotal(sorted[0]).toLocaleString("id-ID")} poin)</p>}
        </section>

        <section className={css.card}>
          <p className={css.kicker}>KENDALI 5 TAHAP</p>
          {STAGES.map((label, idx) => {
            const num = idx + 1;
            const opened = stage >= num;
            return (
              <div key={label} className={css.row}>
                <span className={css.body}><b>{num}.</b> {label}</span>
                <Button size="m" variant={opened ? "secondary" : "primary"} icon={<Play />} disabled={!locked} onClick={() => setConfirmStage(num)}>
                  {opened ? "Tampil ulang" : "Buka"}
                </Button>
              </div>
            );
          })}
          {!locked && <Banner tone="info">Kunci skor final terlebih dahulu untuk membuka tahap layar besar.</Banner>}
        </section>

        <ConfirmDialog
          open={confirmStage !== null}
          title={confirmStage ? `Tampilkan ${STAGES[confirmStage - 1]}?` : ""}
          body="Tahap ini akan langsung tampil di layar besar Award Night."
          confirmLabel="Tampilkan sekarang"
          onCancel={() => setConfirmStage(null)}
          onConfirm={() => {
            if (confirmStage !== null) {
              setStage(confirmStage);
              toast.show({ text: `${STAGES[confirmStage - 1]} ditampilkan`, tone: "success" });
            }
            setConfirmStage(null);
          }}
        />
      </div>
    </ScreenContent>
  );
}
