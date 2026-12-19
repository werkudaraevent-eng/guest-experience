"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import { SAMPLE_VOTE_SESSIONS } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

/** Vote umum (FigCraft halaman 21b): penilaian skala 1 sampai 5 kotak angka. */
export function VoteScreen({ isBod = false }: { isBod?: boolean }) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [sent, setSent] = useState(false);
  const toast = useToast();
  const active = SAMPLE_VOTE_SESSIONS[0];
  const allFilled = active.options.every(opt => scores[opt] !== undefined);

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <span className={css.kicker}>VOTE UMUM</span>
            <Pill tone="success">Dibuka</Pill>
          </div>
          <h2 className={css.heading}>{active.title}</h2>
          <p className={css.body}>{active.description}</p>
          {isBod && <Pill tone="gold"><ShieldCheck size={14} aria-hidden /> Penilaian Juri BOD</Pill>}
          <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>
        </section>

        {sent ? (
          <section className={`${css.card} ${css.cardSuccess}`}>
            <h2 className={css.heading}>Penilaian terkirim</h2>
            <p className={css.body}>Terima kasih sudah berpartisipasi pada {active.title}.</p>
            <Button variant="secondary" block onClick={() => setSent(false)}>Ubah pilihan</Button>
          </section>
        ) : (
          <div className={css.stack}>
            {active.options.map(opt => (
              <section key={opt} className={css.card}>
                <p className={css.heading}>{opt}</p>
                <div className={css.scale5} role="group" aria-label={`Nilai untuk ${opt}`}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      type="button"
                      className={`${css.scaleBtn} ${scores[opt] === n ? css.scaleBtnActive : ""}`}
                      onClick={() => setScores(prev => ({ ...prev, [opt]: n }))}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <Button block disabled={!allFilled} onClick={() => { setSent(true); toast.show({ text: "Vote berhasil dikirim", tone: "success" }); }}>
              Kirim penilaian
            </Button>
          </div>
        )}
      </div>
    </ScreenContent>
  );
}
