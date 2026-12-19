"use client";

import { useState } from "react";
import { Lock, Mic, ShieldCheck } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import { SAMPLE_KARAOKE_BATTLES } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

const QUICK = [50, 70, 85, 100] as const;

type Scores = { vocal: number | null; stage: number | null; teamwork: number | null };

/**
 * Karaoke Battle HP peserta & BOD (desain final 9aj, KARAOKE-BATTLE-FINAL.md).
 * Nilai TIDAK PERNAH tampil di HP maupun layar besar; hanya jumlah suara masuk.
 */
export function KaraokeScreen({ myGroupName = "Paralayang", isBod = false }: { myGroupName?: string; isBod?: boolean }) {
  const [scores, setScores] = useState<Scores>({ vocal: null, stage: null, teamwork: null });
  const [sent, setSent] = useState(false);
  const [editing, setEditing] = useState(false);
  const toast = useToast();

  const activeBattle = SAMPLE_KARAOKE_BATTLES[1];
  const votingTeam = activeBattle.groupA; // Jodipan sedang dinilai
  const isOwnTeam = votingTeam.toLowerCase() === myGroupName.toLowerCase();
  const ready = scores.vocal !== null && scores.stage !== null && scores.teamwork !== null;
  const showForm = !isOwnTeam && (!sent || editing);

  function submit() {
    if (!ready) return;
    setSent(true);
    setEditing(false);
    toast.show({ text: "Nilaimu terkirim", tone: "success" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={`${css.card} ${css.cardDark}`}>
          <div className={css.row}>
            <span className={css.kickerDark}>MALAM HARI 1 · SEL 5 JAN · BATTLE {activeBattle.order} DARI 3</span>
            <Pill tone="onmedia">Vote dibuka</Pill>
          </div>
          <h2 className={css.heading}>{activeBattle.groupA} VS {activeBattle.groupB}</h2>
          <p className={css.bodyDark}>Sedang dinilai: {votingTeam} · 31 / 50 penonton · BOD 1 / 2</p>
          {isBod && <Pill tone="gold"><ShieldCheck size={14} aria-hidden /> Penilaian BOD · bobot 60%</Pill>}
        </section>

        {isOwnTeam ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Kelompokmu sedang dinilai</h2>
              <Lock size={20} aria-hidden />
            </div>
            <p className={css.body}>Kelompokmu tidak menilai dirinya sendiri. Saat ini 31 penonton dan 1 BOD sudah mengirim suara.</p>
          </section>
        ) : showForm ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Nilai {votingTeam}</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>Isi ketiga kriteria (0 sampai 100) lalu kirim. Kamu dapat mengubah nilai selama vote dibuka.</p>

            {([
              ["vocal", "Vokal dan harmoni"],
              ["stage", "Aksi panggung"],
              ["teamwork", "Kekompakan"],
            ] as const).map(([key, label]) => (
              <div key={key} className={css.scoreInputRow}>
                <div className={css.row}>
                  <span className={css.body}><b>{label}</b></span>
                  <span className={css.scoreVal}>{scores[key] ?? "-"}</span>
                </div>
                <div className={css.quickRow}>
                  {QUICK.map(val => (
                    <button
                      key={val}
                      type="button"
                      className={`${css.quickBtn} ${scores[key] === val ? css.quickBtnActive : ""}`}
                      onClick={() => setScores(prev => ({ ...prev, [key]: val }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <Button block disabled={!ready} onClick={submit}>
              {sent ? "Simpan perubahan nilai" : "Kirim nilai"}
            </Button>
          </section>
        ) : (
          <section className={`${css.card} ${css.cardSuccess}`}>
            <h2 className={css.heading}>Nilaimu terkirim</h2>
            <p className={css.body}>Terima kasih sudah menilai {votingTeam}. Kamu masih dapat mengubah nilai selama vote dibuka.</p>
            <Button variant="secondary" block onClick={() => setEditing(true)}>Ubah nilai</Button>
          </section>
        )}

        <section className={css.card}>
          <p className={css.kicker}>MALAM HARI 1 · SEL 5 JAN · 19.30 SAMPAI 21.00</p>
          {SAMPLE_KARAOKE_BATTLES.map(b => (
            <div key={b.id} className={css.row}>
              <div>
                <p className={css.body}><b>{b.time}</b> · {b.groupA} vs {b.groupB}</p>
              </div>
              <Pill tone={b.status === "berlangsung" ? "active" : b.status === "selesai" ? "success" : "neutral"}>
                {b.status === "berlangsung" ? "Berlangsung" : b.status === "selesai" ? "Selesai" : "Menunggu"}
              </Pill>
            </div>
          ))}
        </section>

        <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>
      </div>
    </ScreenContent>
  );
}
