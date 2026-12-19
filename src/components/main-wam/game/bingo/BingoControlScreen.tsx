"use client";

import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import css from "../game.module.css";

type Item = { id: string; group: string; cell: string; status: "tinjau" | "sah" | "tolak" };

/** Kendali panitia Night Bingo: antrean tinjauan, audit lolos, pratinjau layar TV tanpa peringkat. */
export function BingoControlScreen() {
  const [tab, setTab] = useState<"tinjau" | "audit" | "tv">("tinjau");
  const [items, setItems] = useState<Item[]>([
    { id: "nb-1", group: "Paralayang", cell: "Balap mobil dua orang", status: "tinjau" },
    { id: "nb-2", group: "Jodipan", cell: "Lampion taman utama", status: "tinjau" },
    { id: "nb-3", group: "Tugu", cell: "Bianglala berputar", status: "sah" },
  ]);
  const toast = useToast();

  function setStatus(id: string, status: Item["status"], msg: string) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, status } : i));
    toast.show({ text: msg, tone: status === "sah" ? "success" : "info" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Segmented<"tinjau" | "audit" | "tv">
          label="Tab Night Bingo"
          value={tab}
          onChange={setTab}
          options={[
            { value: "tinjau", label: "Tinjauan" },
            { value: "audit", label: "Audit" },
            { value: "tv", label: "Layar TV" },
          ]}
        />

        {tab === "tv" ? (
          <div className={css.stage16x9}>
            <span className={css.kickerDark}>MALAM HARI 2 · RAB 6 JAN · NIGHT BINGO LIVE</span>
            <p className={css.stageVotes}>42 kotak sah</p>
            <p className={css.bodyDark}>6 kelompok bermain · Tanpa peringkat</p>
            <Pill tone="onmedia">Sisa waktu 48 menit</Pill>
          </div>
        ) : (
          <div className={css.stack}>
            {items.filter(i => tab === "tinjau" ? i.status === "tinjau" : i.status === "sah").map(item => (
              <section key={item.id} className={css.card}>
                <div className={css.row}>
                  <div>
                    <p className={css.kicker}>{item.group}</p>
                    <h2 className={css.heading}>{item.cell}</h2>
                  </div>
                  <Pill tone={item.status === "sah" ? "success" : "warning"}>{item.status === "sah" ? "Sah" : "Menunggu"}</Pill>
                </div>
                <div className={css.rowWrap}>
                  {tab === "tinjau" ? (
                    <>
                      <Button size="m" icon={<Check />} onClick={() => setStatus(item.id, "sah", "Foto disahkan")}>Setuju</Button>
                      <Button size="m" variant="danger-outline" icon={<RotateCcw />} onClick={() => setStatus(item.id, "tolak", "Diminta ulangi")}>Ulangi</Button>
                    </>
                  ) : (
                    <Button size="m" variant="danger-outline" icon={<RotateCcw />} onClick={() => setStatus(item.id, "tinjau", "Persetujuan dibatalkan")}>Batalkan persetujuan</Button>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </ScreenContent>
  );
}
