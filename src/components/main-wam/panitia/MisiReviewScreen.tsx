"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import css from "../game/game.module.css";

type QueueItem = { id: string; scope: "kelompok" | "mandiri"; who: string; title: string; points: number; status: "menunggu" | "disetujui" | "ditolak" };

const INITIAL: QueueItem[] = [
  { id: "q-1", scope: "kelompok", who: "Paralayang", title: "Sate pertama di Batu", points: 40, status: "menunggu" },
  { id: "q-2", scope: "kelompok", who: "Jodipan", title: "Alun-Alun Batu", points: 40, status: "menunggu" },
  { id: "q-3", scope: "mandiri", who: "Rani", title: "Pose plank 30 detik", points: 50, status: "menunggu" },
];

export function MisiReviewScreen() {
  const [scope, setScope] = useState<"kelompok" | "mandiri">("kelompok");
  const [items, setItems] = useState<QueueItem[]>(INITIAL);
  const toast = useToast();

  function decide(id: string, status: "disetujui" | "ditolak") {
    setItems(prev => prev.map(i => i.id === id ? { ...i, status } : i));
    toast.show({ text: status === "disetujui" ? "Misi disetujui" : "Misi ditolak", tone: status === "disetujui" ? "success" : "info" });
  }

  const shown = items.filter(i => i.scope === scope);
  return (
    <ScreenContent>
      <div className={css.stack}>
        <Segmented<"kelompok" | "mandiri">
          label="Tab Persetujuan Misi"
          value={scope}
          onChange={setScope}
          options={[{ value: "kelompok", label: "Kelompok" }, { value: "mandiri", label: "Mandiri" }]}
        />
        {shown.map(item => (
          <section key={item.id} className={css.card}>
            <div className={css.row}>
              <div>
                <p className={css.kicker}>{item.who}</p>
                <h2 className={css.heading}>{item.title}</h2>
              </div>
              <Pill tone={item.status === "disetujui" ? "success" : item.status === "ditolak" ? "error" : "warning"}>
                +{item.points}
              </Pill>
            </div>
            {item.status === "menunggu" ? (
              <div className={css.rowWrap}>
                <Button size="m" icon={<Check />} onClick={() => decide(item.id, "disetujui")}>Setuju</Button>
                <Button size="m" variant="danger-outline" icon={<X />} onClick={() => decide(item.id, "ditolak")}>Tolak</Button>
              </div>
            ) : (
              <p className={css.body}>Status: {item.status === "disetujui" ? "Disetujui" : "Ditolak"}</p>
            )}
          </section>
        ))}
      </div>
    </ScreenContent>
  );
}
