"use client";

import { useState, type ReactNode } from "react";
import { EyeOff, Trash2 } from "lucide-react";
import { Button, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import css from "../game/game.module.css";

type CommentReport = { id: string; author: string; reason: string; body: string; status: "dilaporkan" | "disembunyikan" | "dihapus" };

const INITIAL: CommentReport[] = [
  { id: "cr-1", author: "Bima", reason: "Spam", body: "Contoh komentar yang dilaporkan peserta.", status: "dilaporkan" },
];

export function ModerationTabs({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<"foto" | "komentar">("foto");
  const [comments, setComments] = useState<CommentReport[]>(INITIAL);
  const toast = useToast();

  function update(id: string, status: CommentReport["status"], msg: string) {
    setComments(prev => prev.map(c => c.id === id ? { ...c, status } : c));
    toast.show({ text: msg, tone: "info" });
  }

  return (
    <div className={css.stack}>
      <div style={{ padding: "12px 16px 0" }}>
        <Segmented<"foto" | "komentar">
          label="Jenis moderasi"
          value={tab}
          onChange={setTab}
          options={[{ value: "foto", label: "Foto" }, { value: "komentar", label: "Komentar" }]}
        />
      </div>
      {tab === "foto" ? children : (
        <div className={css.stack} style={{ padding: "0 16px 24px" }}>
          {comments.map(c => (
            <section key={c.id} className={css.card}>
              <div className={css.row}>
                <span className={css.heading}>{c.author}</span>
                <Pill tone={c.status === "dilaporkan" ? "warning" : "neutral"}>{c.reason}</Pill>
              </div>
              <p className={css.body}>{c.body}</p>
              {c.status === "dilaporkan" ? (
                <div className={css.rowWrap}>
                  <Button size="m" variant="secondary" icon={<EyeOff />} onClick={() => update(c.id, "disembunyikan", "Komentar disembunyikan")}>Sembunyikan</Button>
                  <Button size="m" variant="danger-outline" icon={<Trash2 />} onClick={() => update(c.id, "dihapus", "Komentar dihapus")}>Hapus</Button>
                </div>
              ) : (
                <p className={css.kicker}>Status: {c.status}</p>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
