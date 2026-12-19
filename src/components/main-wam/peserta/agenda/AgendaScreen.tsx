"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, Cloud, CloudRain, CloudSun, Hourglass, Sun } from "lucide-react";
import type { AgendaDayTab, AgendaRow } from "@/lib/main-wam/peserta/agenda";
import { mainWamPath } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { ScreenContent, ShellChrome } from "@/components/main-wam/shell";
import { EmptyState } from "@/components/main-wam/ui";
import { OfflineBanner } from "../Live";
import { AgendaDayTabs } from "./AgendaDayTabs";
import { AgendaTimeline } from "./AgendaTimeline";
import { DaySwipe } from "./DaySwipe";
import css from "../peserta.module.css";
import own from "./agenda.module.css";

/** Where a tab goes: a day of the event (?hari=2) or a Persiapan day (?hari=h3). */
const tabHref = (item: AgendaDayTab) => (item.prep ? mainWamPath.agendaPrep(Number(item.key.slice(1))) : mainWamPath.agenda(item.number));

const WEATHER_BY_DAY: Record<number, { title: string; line1: string; line2: string; icon: "rain" | "cloud" | "sun" | "partly" }> = {
  1: {
    title: "Batu sore dan malam: hujan ringan",
    line1: "18 sampai 19°C · peluang hujan 90%",
    line2: "Petir mungkin sekitar 18.00, reda sekitar 20.00",
    icon: "rain",
  },
  2: {
    title: "Berawan, hujan sore",
    line1: "18 sampai 24°C · peluang hujan 70%",
    line2: "Hujan diperkirakan mulai sekitar 14.00",
    icon: "rain",
  },
  3: {
    title: "Berawan",
    line1: "18 sampai 24°C · peluang hujan 40%",
    line2: "Berawan sepanjang hari",
    icon: "cloud",
  },
  4: {
    title: "Cerah",
    line1: "18 sampai 25°C · peluang hujan 10%",
    line2: "Cerah sampai siang, berawan mulai sekitar 13.00",
    icon: "sun",
  },
};

function WeatherIcon({ kind }: { kind: "rain" | "cloud" | "sun" | "partly" }) {
  if (kind === "rain") return <CloudRain aria-hidden />;
  if (kind === "sun") return <Sun aria-hidden />;
  if (kind === "cloud") return <Cloud aria-hidden />;
  return <CloudSun aria-hidden />;
}

/**
 * Agenda (FigCraft 8150, 8240, 8289, 8338):
 * Header krem hangat dengan label SHAPING TOMORROW · AGENDA dan 5 pil tanggal (aktif merah penuh, teks putih),
 * kartu cuaca ringkas 3 baris (kecuali H-3), lalu daftar kartu sesi tanpa rel/dot vertikal.
 */
export function AgendaScreen({ migrated, days, day, tab, rows, anyPublished, since, forceOffline }: {
  migrated: boolean; days: AgendaDayTab[]; day: number; tab?: string;
  rows: AgendaRow[]; anyPublished: boolean; since: string; forceOffline?: boolean;
}) {
  const t = useT();
  const key = tab ?? String(day);
  const index = days.findIndex(item => item.key === key);
  const current = days[index];
  const prev = index > 0 ? tabHref(days[index - 1]) : null;
  const next = index >= 0 && index < days.length - 1 ? tabHref(days[index + 1]) : null;
  const title = current?.prep ? t("ceklis.tabPrep") : t("peserta.agenda.title", { n: current?.number ?? day });
  const weather = !current?.prep ? WEATHER_BY_DAY[current?.number ?? day] ?? WEATHER_BY_DAY[2] : null;

  return <ScreenContent className={own.screen}>
    <ShellChrome hideTopBar />
    <header className={own.agendaHeader}>
      <p className={own.eyebrow}>SHAPING TOMORROW · AGENDA</p>
      <h1 className={own.srOnly}>{title}</h1>
      <AgendaDayTabs className={css.dayTabs} current={key} days={days} hrefOf={tabHref} label={t("ui.eventDays")} />
    </header>
    <OfflineBanner since={since} force={forceOffline} />
    {weather && (
      <Link href="/wam2026/kondisi-batu" className={own.weatherCard}>
        <span className={own.weatherIconBox}>
          <WeatherIcon kind={weather.icon} />
        </span>
        <span className={own.weatherText}>
          <span className={own.weatherTitle}>{weather.title}</span>
          <span className={own.weatherSub}>{weather.line1}</span>
          <span className={own.weatherSub}>{weather.line2}</span>
        </span>
        <ChevronRight className={own.weatherChev} aria-hidden />
      </Link>
    )}
    <DaySwipe prev={prev} next={next} className={css.daySwipe}>
      {!migrated
        ? <EmptyState icon={<Hourglass />} title={t("peserta.waiting.title")}>{t("peserta.waiting.agenda")}</EmptyState>
        : !rows.length
          ? <EmptyState icon={<CalendarDays />} title={t("peserta.now.emptyTitle")}>{anyPublished ? undefined : t("peserta.now.emptySub")}</EmptyState>
          : <AgendaTimeline rows={rows} dayNumber={current?.prep ? 0 : (current?.number ?? day)} label={current ? t("peserta.agenda.sessionsOf", { day: current.day, date: current.date }) : t("peserta.agenda.sessions")} />}
    </DaySwipe>
  </ScreenContent>;
}
