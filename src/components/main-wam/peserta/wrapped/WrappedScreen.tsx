"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill } from "@/components/main-wam/ui";
import { SAMPLE_WRAPPED_RANI } from "@/lib/main-wam/sample-v2";
import css from "../v2.module.css";

/** WAM Wrapped (FigCraft B9): 12 langkah cerita + rincian poin WLM + kartu bagikan 9:16. */
export function WrappedScreen({ name }: { name: string }) {
  const w = SAMPLE_WRAPPED_RANI;
  const personalTotal = w.personalBreakdown.misiMandiri + w.personalBreakdown.fotoMomen + w.personalBreakdown.guessTheSpot + w.personalBreakdown.wahana;
  const groupBonus = w.groupMissionPoints + w.groupRankPoints;
  const groupShare = Math.ceil(groupBonus / w.groupSize);
  const wlmTotal = personalTotal + groupShare;

  const steps = [
    { kicker: "WAM 2026 WRAPPED", title: `Halo, ${name}`, body: "Empat hari penuh cerita di Kota Batu, terangkum khusus untukmu.", dark: true },
    { kicker: "FOTOMU", title: `${w.photosTaken} foto diambil`, body: `Tersebar di ${w.sessionsSpread} sesi selama acara.` },
    { kicker: "KEHADIRAN", title: `${w.sessionsAttended} dari ${w.sessionsTotal} sesi`, body: `Sesi pertama: ${w.firstSession}. Terakhir: ${w.lastSession}.` },
    { kicker: "HARI PALING RAMAI", title: w.busiestDay, body: "Hari dengan interaksi dan kegiatan terbanyak sepanjang perjalanan." },
    { kicker: "MOMEN FAVORIT", title: w.favoriteSession, body: "Terima kasih sudah menyimpan kenangan bersama tim." },
    { kicker: "MISI KELOMPOK", title: `${w.groupName} · ${w.groupMissionPoints} poin`, body: "Kolaborasi lintas departemen yang menguatkan kekompakan." },
    { kicker: "JEJAK KARBON", title: `${w.carbonKg} kg CO₂e`, body: `Rata-rata peserta ${w.carbonAverageKg} kg CO₂e dari perjalanan, hotel, dan makan.` },
    { kicker: "GAME KELOMPOK", title: "4 tantangan seru", body: "Guess the Spot 836 · Karaoke 923 · Night Bingo 1.125 · Wahana 655." },
    { kicker: "KLASEMEN & MOZAIK", title: `Peringkat ${w.groupRank} · ${w.groupTotalScore.toLocaleString("id-ID")} poin`, body: `Mozaik WAM terisi ${w.mosaicFilled} dari ${w.mosaicTotal} foto.`, formula: true },
    { kicker: "AWARD NIGHT", title: "Kamis, 7 Jan · 18.00", body: "Malam apresiasi dan penutupan cerita Shaping Tomorrow.", dark: true },
    { kicker: "PESAN BOD", title: "Terima kasih", body: w.bodNote },
    { kicker: "KARTU BAGIKAN 9:16", title: "Sampai jumpa di 2027", body: "Simpan tangkapan layar kartu ini untuk dibagikan.", share: true },
  ];

  const [step, setStep] = useState(0);
  const current = steps[step];

  return (
    <ScreenContent>
      <div className={css.stack}>
        <div className={css.wrapDots} aria-label={`Langkah ${step + 1} dari ${steps.length}`}>
          {steps.map((_, i) => <span key={i} className={`${css.wrapDot} ${i <= step ? css.wrapDotActive : ""}`} />)}
        </div>

        <section className={`${css.wrapCard} ${current.dark ? css.wrapDark : ""}`}>
          <div className={css.stack}>
            <span className={current.dark ? css.kickerOnDark : css.kicker}>{current.kicker}</span>
            <h2 className={css.title}>{current.title}</h2>
            <p className={current.dark ? css.bodyOnDark : css.body}>{current.body}</p>
            {current.formula && (
              <div className={css.formulaBox}>
                <p className={css.kicker}>RINCIAN POIN WLM (CONTOH)</p>
                <div className={css.formulaLine}><span>Poin pribadi</span><span>{personalTotal.toLocaleString("id-ID")}</span></div>
                <div className={css.formulaLine}><span>Bonus kelompok ({groupBonus.toLocaleString("id-ID")} ÷ {w.groupSize})</span><span>+{groupShare}</span></div>
                <div className={css.formulaTotal}><span>Total WLM</span><span>{wlmTotal.toLocaleString("id-ID")}</span></div>
                <span className={css.rowSub}>Dikirim ke WLM oleh admin setelah Award Night.</span>
              </div>
            )}
            {current.share && (
              <div className={css.shareCard}>
                <span className={css.kickerOnDark}>WAM 2026</span>
                <div>
                  <p className={css.title}>{name}</p>
                  <p className={css.bodyOnDark}>{w.groupName} · {w.photosTaken} foto · {w.sessionsAttended}/{w.sessionsTotal} sesi</p>
                </div>
                <span className={css.kickerOnDark}><Sparkles size={14} aria-hidden /> SHAPING TOMORROW</span>
              </div>
            )}
          </div>
          <Pill tone={current.dark ? "onmedia" : "neutral"}>Langkah {step + 1} / {steps.length}</Pill>
        </section>

        <div className={css.wrapNav}>
          <Button variant="secondary" icon={<ChevronLeft />} disabled={step === 0} onClick={() => setStep(s => Math.max(0, s - 1))}>
            Sebelumnya
          </Button>
          <Button icon={<ChevronRight />} disabled={step === steps.length - 1} onClick={() => setStep(s => Math.min(steps.length - 1, s + 1))}>
            Berikutnya
          </Button>
        </div>
      </div>
    </ScreenContent>
  );
}
