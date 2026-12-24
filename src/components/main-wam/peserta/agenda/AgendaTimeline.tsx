"use client";

import Link from "next/link";
import { Bus, CalendarDays, ChevronRight, Cloud, CloudRain, CloudSun, ListChecks, Sparkles, Sun, Trophy, Utensils, type LucideIcon } from "lucide-react";
import type { AgendaKind, AgendaRow } from "@/lib/main-wam/peserta/agenda";
import { mainWamPath } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { Pressable, SrOnly, cx } from "@/components/main-wam/ui";
import css from "./agenda.module.css";

function gameHrefOf(title: string): string | null {
  const lower = title.toLowerCase();
  if (lower.includes("guess the spot")) return "/wam2026/game/guess-the-spot";
  if (lower.includes("night bingo") || lower.includes("batu night spectacular")) return "/wam2026/game/night-bingo";
  if (lower.includes("karaoke")) return "/wam2026/game/karaoke";
  if (lower.includes("wahana") || lower.includes("jatim park")) return "/wam2026/game/wahana";
  if (lower.includes("vote")) return "/wam2026/game/vote";
  return null;
}

/** The icon of each kind of entry (still exported for SessionScreen kicker). */
export const KIND_ICONS: Record<AgendaKind, LucideIcon> = { sesi: CalendarDays, makan: Utensils, perjalanan: Bus, jeda: Sparkles };

function tempFor(row: AgendaRow, dayNumber: number): { icon: "sun" | "cloud" | "rain" | "partly"; label: string } | null {
  if (dayNumber === 0 || row.kind === "perjalanan") return null;
  const lowerTitle = row.title.toLowerCase();
  const lowerPlace = (row.place ?? "").toLowerCase();
  if (lowerTitle.includes("siapkan untuk award night") || lowerPlace.includes("kamarmu")) return null;
  if (lowerTitle.includes("night bingo") || lowerTitle.includes("karaoke") || lowerTitle.includes("batu night")) return null;
  if (lowerTitle.includes("wahana") || lowerTitle.includes("jatim park")) return null;
  const hour = Number.parseInt(row.start.split(".")[0] ?? row.start.split(":")[0] ?? "12", 10);
  if (dayNumber === 1) return hour < 17 ? null : hour < 20 ? { icon: "rain", label: "18°C" } : { icon: "partly", label: "18°C" };
  if (dayNumber === 4) return { icon: "sun", label: hour < 8 ? "18°C" : "21°C" };
  if (dayNumber === 3) return { icon: hour >= 18 ? "partly" : "cloud", label: hour < 8 ? "18°C" : hour < 10 ? "21°C" : hour >= 18 ? "19°C" : "24°C" };
  if (hour < 8) return { icon: "cloud", label: "19°C" };
  if (hour < 12) return { icon: "cloud", label: "21°C" };
  if (hour < 14) return { icon: "partly", label: "24°C" };
  if (hour < 16) return { icon: "rain", label: "22°C" };
  return { icon: "rain", label: "20°C" };
}

function SmallWeather({ kind }: { kind: "sun" | "cloud" | "rain" | "partly" }) {
  if (kind === "sun") return <Sun aria-hidden />;
  if (kind === "rain") return <CloudRain aria-hidden />;
  if (kind === "cloud") return <Cloud aria-hidden />;
  return <CloudSun aria-hidden />;
}

/**
 * Daftar sesi harian sesuai FigCraft (8150, 8240, 8289, 8338):
 * Kolom kiri jam + cuaca ringan (tanpa rel/dot), kolom kanan kartu putih membulat (border merah saat live),
 * chip status & jenis lembut tanpa ikon/huruf besar, tombol Buka game penuh untuk baris game.
 */
export function AgendaTimeline({ rows, label, dayNumber = 2 }: { rows: AgendaRow[]; label: string; dayNumber?: number }) {
  const t = useT();
  return <ol className={css.timeline} aria-label={label}>
    {rows.map(row => {
      const cancelled = row.status === "cancelled";
      const gameHref = gameHrefOf(row.title);
      const isPrep = row.title.toLowerCase().includes("siapkan untuk award night");
      const kindLabel = gameHref ? "Game" : isPrep ? "Persiapan" : t(`peserta.session.kind.${row.kind}`);
      const weather = tempFor(row, dayNumber);
      return <li key={row.id} className={css.item} data-status={row.status} data-kind={row.kind} data-next={row.next || undefined}>
        <div className={css.timeCol}>
          <span className={css.time}>
            {row.start}
            {row.end && <SrOnly>{t("ui.untilSr")}{row.end}</SrOnly>}
          </span>
          {weather && (
            <span className={css.miniWeather} aria-label={`Perkiraan suhu ${weather.label}`}>
              <SmallWeather kind={weather.icon} />
              <span>{weather.label}</span>
            </span>
          )}
        </div>
        <div className={css.card}>
          <Pressable href={cancelled ? undefined : mainWamPath.session(row.id)} className={css.cardLink}>
            <span className={css.cardHead}>
              <span className={css.title}>{row.title}</span>
              {!cancelled && <ChevronRight className={css.chev} aria-hidden />}
            </span>
            {row.place && <span className={css.place}>{row.place}</span>}
            <span className={css.tags}>
              {row.status === "done" && <span className={cx(css.pill, css.pillDone)}>Selesai</span>}
              {row.status === "live" && <span className={cx(css.pill, css.pillLive)}>Sedang berlangsung</span>}
              {row.next && <span className={cx(css.pill, css.pillNext)}>Berikutnya</span>}
              {cancelled && <span className={cx(css.pill, css.pillErr)}>Dibatalkan</span>}
              {row.changed && <span className={cx(css.pill, css.pillWarn)}>Jam berubah</span>}
              <span className={cx(css.pill, css.pillKind)}>{kindLabel}</span>
              {row.kuis && <span className={cx(css.pill, css.pillKind)}><Trophy aria-hidden />{t("peserta.agenda.kuis")}</span>}
              {row.ceklis && <span className={cx(css.pill, css.pillKind)}><ListChecks aria-hidden />{t("ceklis.chip", { n: `${row.ceklis.done}/${row.ceklis.total}` })}</span>}
              {row.misi ? <span className={cx(css.pill, css.pillKind)}>{t("peserta.agenda.misi", { n: row.misi })}</span> : null}
            </span>
          </Pressable>
          {/* Only while the session runs: before it starts there is nothing to play yet (owner, 24 Dec 2026). */}
          {gameHref && row.status === "live" && (
            <Link href={gameHref} className={css.gameBtn}>Buka game</Link>
          )}
        </div>
      </li>;
    })}
  </ol>;
}
