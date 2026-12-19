"use client";

import { useState } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Pill, Switch, useToast } from "@/components/main-wam/ui";
import { SAMPLE_WAHANA_RIDES } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

/** Kendali panitia Wahana Jatim Park 1: saklar Aktif/Nonaktif per wahana. */
export function WahanaControlScreen() {
  const [activeMap, setActiveMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SAMPLE_WAHANA_RIDES.map(r => [r.id, r.active])),
  );
  const toast = useToast();

  return (
    <ScreenContent>
      <div className={css.stack}>
        <p className={css.body}>Matikan wahana bila sedang antre panjang atau tutup. Status perawatan tidak ditampilkan ke peserta.</p>
        {SAMPLE_WAHANA_RIDES.map(r => {
          const on = activeMap[r.id] ?? true;
          return (
            <div key={r.id} className={css.card}>
              <div className={css.row}>
                <div>
                  <p className={css.rideName}>{r.name}</p>
                  <p className={css.rideMeta}>{r.tier} · +{r.points} poin{r.reserve ? " · Cadangan" : ""}</p>
                </div>
                <div className={css.rowWrap}>
                  <Pill tone={on ? "success" : "neutral"}>{on ? "Aktif" : "Mati"}</Pill>
                  <Switch
                    checked={on}
                    label={`Aktifkan ${r.name}`}
                    onChange={next => {
                      setActiveMap(p => ({ ...p, [r.id]: next }));
                      toast.show({ text: `${r.name} ${next ? "diaktifkan" : "dinonaktifkan"}`, tone: "info" });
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
