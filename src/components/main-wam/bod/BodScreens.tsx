"use client";

import { BarChart3, Leaf, ShieldCheck, Users } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, GroupBadge, Pill } from "@/components/main-wam/ui";
import { SAMPLE_GROUPS_V2, groupTotalScore } from "@/lib/main-wam/sample-v2";
import css from "../game/game.module.css";

/** Beranda BOD (FigCraft D5): tombol utama Buka Data BOD dan Klasemen langsung sementara. */
export function BodHomeScreen({ name }: { name: string }) {
  const sorted = [...SAMPLE_GROUPS_V2].sort((a, b) => groupTotalScore(b) - groupTotalScore(a));
  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <span className={css.kicker}>KAM, 7 JAN · KOTA BATU</span>
            <Pill tone="primary"><ShieldCheck size={14} aria-hidden /> BOD</Pill>
          </div>
          <h2 className={css.heading}>Selamat datang, {name}</h2>
          <Button block icon={<BarChart3 />} href="/wam2026/bod/data">Buka Data BOD</Button>
        </section>

        <Banner tone="warning">Hanya untuk BOD · Klasemen Sementara (data contoh sebelum migrasi game aktif).</Banner>

        <p className={css.kicker}>KLASEMEN LANGSUNG</p>
        {sorted.map((g, idx) => (
          <div key={g.id} className={css.card}>
            <div className={css.row}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className={css.numM}>{idx + 1}</span>
                <GroupBadge number={g.number} size="s" label={`Kelompok ${g.number}`} />
                <div>
                  <p className={css.body}><b>{g.name}</b></p>
                  <p className={css.kicker}>Spot {g.scores.gts} · Karaoke {g.scores.karaoke} · Bingo {g.scores.bingo} · Wahana {g.scores.wahana}</p>
                </div>
              </div>
              <span className={css.numM}>{groupTotalScore(g).toLocaleString("id-ID")}</span>
            </div>
          </div>
        ))}
      </div>
    </ScreenContent>
  );
}

/** Data BOD (FigCraft D5): skor per game, kehadiran per sesi, ringkasan kuesioner/MBTI, jejak karbon acara. */
export function BodDataScreen() {
  return (
    <ScreenContent>
      <div className={css.stack}>
        <Banner tone="info">Hanya untuk BOD. Data kuesioner dan MBTI tampil sebagai informasi, tidak dipakai untuk pembagian kelompok.</Banner>

        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Kehadiran per sesi</h2>
            <Users size={18} aria-hidden />
          </div>
          <p className={css.body}>Hanya menampilkan sesi yang absen wajahnya dinyalakan.</p>
          <div className={css.row}>
            <span className={css.body}>Pemaparan departemen (Rab, 6 Jan 08.00)</span>
            <Pill tone="success">54 / 60</Pill>
          </div>
        </section>

        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Jejak karbon acara</h2>
            <Leaf size={18} aria-hidden />
          </div>
          <p className={css.numL}>7.740 kg</p>
          <p className={css.body}>CO₂e total estimasi 60 peserta (perjalanan kereta Yogyakarta sampai Malang, hotel, dan makan).</p>
        </section>

        <section className={css.card}>
          <h2 className={css.heading}>Profil peserta &amp; MBTI (info)</h2>
          <p className={css.body}>60 peserta aktif · 6 kelompok × 10 orang · Kuesioner lengkap 100%.</p>
          <p className={css.body}>MBTI ditampilkan sebagai referensi pengenalan tim saja dan tidak menjadi parameter pembagian kelompok.</p>
        </section>
      </div>
    </ScreenContent>
  );
}
