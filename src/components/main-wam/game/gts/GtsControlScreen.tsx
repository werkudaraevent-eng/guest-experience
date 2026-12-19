"use client";

import { useState } from "react";
import { Clock, Lock, Play } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import { SAMPLE_GTS_SESSIONS } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

/** Kendali panitia Guess the Spot: Buka 1 jam, +15 menit, Tutup dan simpan, lihat 5 slot foto per sesi. */
export function GtsControlScreen() {
  const [statuses, setStatuses] = useState<Record<string, "belum" | "dibuka" | "selesai">>({ "gts-1": "dibuka", "gts-2": "belum" });
  const [extraMin, setExtraMin] = useState<Record<string, number>>({});
  const toast = useToast();

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Banner tone="info">Perubahan slot dan foto dilakukan di Admin WAM 2026 → Game &amp; WLM.</Banner>
        {SAMPLE_GTS_SESSIONS.map(s => {
          const st = statuses[s.id] ?? "belum";
          return (
            <section key={s.id} className={css.card}>
              <div className={css.row}>
                <h2 className={css.heading}>{s.title}</h2>
                <Pill tone={st === "dibuka" ? "success" : st === "selesai" ? "neutral" : "warning"}>
                  {st === "dibuka" ? "Dibuka" : st === "selesai" ? "Selesai" : "Belum"}
                </Pill>
              </div>
              <p className={css.body}>Jendela contoh: {s.exampleWindow}{extraMin[s.id] ? ` (+${extraMin[s.id]} mnt)` : ""}</p>
              <div className={css.rowWrap}>
                {st !== "dibuka" && (
                  <Button size="m" icon={<Play />} onClick={() => { setStatuses(p => ({ ...p, [s.id]: "dibuka" })); toast.show({ text: `${s.title} dibuka 1 jam`, tone: "success" }); }}>
                    Buka 1 jam
                  </Button>
                )}
                {st === "dibuka" && (
                  <>
                    <Button size="m" variant="secondary" icon={<Clock />} onClick={() => { setExtraMin(p => ({ ...p, [s.id]: (p[s.id] ?? 0) + 15 })); toast.show({ text: "Ditambah 15 menit", tone: "info" }); }}>
                      +15 menit
                    </Button>
                    <Button size="m" variant="danger-outline" icon={<Lock />} onClick={() => { setStatuses(p => ({ ...p, [s.id]: "selesai" })); toast.show({ text: `${s.title} ditutup`, tone: "success" }); }}>
                      Tutup dan simpan
                    </Button>
                  </>
                )}
              </div>
              <p className={css.kicker}>5 SLOT FOTO (BACA SAJA)</p>
              {s.levels.map(l => (
                <div key={l.level} className={css.row}>
                  <span className={css.body}>{l.label} · {l.grid}×{l.grid}</span>
                  <span className={css.body}>{l.answer}</span>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </ScreenContent>
  );
}
