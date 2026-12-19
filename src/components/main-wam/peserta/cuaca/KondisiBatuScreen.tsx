"use client";

import { CloudSun, Droplets, Sun, Sunrise, Sunset, Wind } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Pill } from "@/components/main-wam/ui";
import css from "../v2.module.css";

export type WeatherView = {
  location: string;
  currentTemp: number;
  condition: string;
  low: number;
  high: number;
  humidity: number;
  windKmh: number;
  uvIndex: number;
  sunrise: string;
  sunset: string;
  updatedAt: string;
  source: "live" | "contoh";
  hourly: { time: string; temp: number; condition: string; rainPct: number }[];
};

/** Kondisi Batu (FigCraft halaman 12): sekarang, per jam, dan rincian udara. */
export function KondisiBatuScreen({ data }: { data: WeatherView }) {
  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.heroCard}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span className={css.kicker}>{data.location}</span>
            <Pill tone={data.source === "live" ? "success" : "neutral"}>
              {data.source === "live" ? "Prakiraan langsung" : "Data contoh"}
            </Pill>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <CloudSun size={48} aria-hidden />
            <div>
              <p className={css.bigNum}>{data.currentTemp}°</p>
              <p className={css.body}>{data.condition} · {data.low}° sampai {data.high}°</p>
            </div>
          </div>
          <p className={css.rowSub}>Diperbarui {data.updatedAt} WIB</p>
        </section>

        <section className={css.stack} aria-label="Per jam">
          <h2 className={css.kicker}>PER JAM</h2>
          <div className={css.hourly}>
            {data.hourly.map(slot => (
              <div key={slot.time} className={css.hourChip}>
                <span className={css.rowSub}>{slot.time}</span>
                <span className={css.medNum}>{slot.temp}°</span>
                <span className={css.rowSub}>{slot.rainPct}%</span>
              </div>
            ))}
          </div>
        </section>

        <div className={css.grid2}>
          <div className={css.statBox}>
            <Wind size={18} aria-hidden />
            <span className={css.statLabel}>Angin</span>
            <span className={css.statValue}>{data.windKmh} km/jam</span>
          </div>
          <div className={css.statBox}>
            <Droplets size={18} aria-hidden />
            <span className={css.statLabel}>Kelembapan</span>
            <span className={css.statValue}>{data.humidity}%</span>
          </div>
          <div className={css.statBox}>
            <Sunrise size={18} aria-hidden />
            <span className={css.statLabel}>Terbit</span>
            <span className={css.statValue}>{data.sunrise}</span>
          </div>
          <div className={css.statBox}>
            <Sunset size={18} aria-hidden />
            <span className={css.statLabel}>Terbenam</span>
            <span className={css.statValue}>{data.sunset}</span>
          </div>
          <div className={css.statBox}>
            <Sun size={18} aria-hidden />
            <span className={css.statLabel}>Indeks UV</span>
            <span className={css.statValue}>{data.uvIndex}</span>
          </div>
        </div>
      </div>
    </ScreenContent>
  );
}
