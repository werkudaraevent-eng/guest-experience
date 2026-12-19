"use client";

import { useState } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import { SAMPLE_VOTE_SESSIONS } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

/** Kendali panitia Vote umum & pratinjau layar TV (jumlah suara & 3 juara tanpa nilai). */
export function VoteControlScreen() {
  const [tab, setTab] = useState<"kendali" | "tv">("kendali");
  const [states, setStates] = useState<Record<string, "menunggu" | "dibuka" | "selesai">>({});
  const toast = useToast();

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
            <span className={css.kickerDark}>VOTE · KOSTUM TERBAIK</span>
            <p className={css.stageVotes}>41 / 60</p>
            <p className={css.bodyDark}>Tiga juara diumumkan tanpa menampilkan angka nilai</p>
          </div>
        ) : (
          <div className={css.stack}>
            {SAMPLE_VOTE_SESSIONS.map(v => {
              const st = states[v.id] ?? v.status;
              return (
                <section key={v.id} className={css.card}>
                  <div className={css.row}>
                    <h2 className={css.heading}>{v.title}</h2>
                    <Pill tone={st === "dibuka" ? "success" : st === "selesai" ? "neutral" : "warning"}>
                      {st === "dibuka" ? "Dibuka" : st === "selesai" ? "Selesai" : "Menunggu"}
                    </Pill>
                  </div>
                  <p className={css.body}>{v.votersCount} / {v.totalVoters} pemilih · Durasi {v.durationMin} menit</p>
                  <div className={css.rowWrap}>
                    <Button size="m" onClick={() => { setStates(p => ({ ...p, [v.id]: "dibuka" })); toast.show({ text: `${v.title} dibuka`, tone: "success" }); }}>Buka</Button>
                    <Button size="m" variant="secondary" onClick={() => { setStates(p => ({ ...p, [v.id]: "selesai" })); toast.show({ text: `${v.title} ditutup`, tone: "info" }); }}>Tutup</Button>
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
