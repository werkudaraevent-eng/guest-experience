"use client";

import { useState } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Pill, Switch, useToast } from "@/components/main-wam/ui";
import css from "../game/game.module.css";

export type ToggleSession = { id: string; title: string; time: string; enabled: boolean };

export function AttendanceToggleScreen({ initial }: { initial: ToggleSession[] }) {
  const [map, setMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(initial.map(s => [s.id, s.enabled])),
  );
  const toast = useToast();

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Banner tone="info">Absen wajah hanya tampil pada sesi yang saklarnya menyala. Contoh bawaan: Pemaparan departemen.</Banner>
        {initial.map(s => {
          const on = map[s.id] ?? false;
          return (
            <div key={s.id} className={css.card}>
              <div className={css.row}>
                <div>
                  <p className={css.body}><b>{s.title}</b></p>
                  <p className={css.kicker}>{s.time}</p>
                </div>
                <div className={css.rowWrap}>
                  <Pill tone={on ? "success" : "neutral"}>{on ? "Aktif" : "Mati"}</Pill>
                  <Switch
                    checked={on}
                    label={`Absen untuk ${s.title}`}
                    onChange={next => {
                      setMap(p => ({ ...p, [s.id]: next }));
                      toast.show({ text: `${s.title}: absen ${next ? "dinyalakan" : "dimatikan"}`, tone: "info" });
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ScreenContent>
  );
}
