"use client";

import type { ReactNode } from "react";
import { Hourglass } from "lucide-react";
import type { HomeData } from "@/lib/main-wam/peserta/home";
import { ChoiceHomeCard } from "@/components/main-wam/pilihan/ChoiceHomeCard";
import { MealsHomeCard } from "@/components/main-wam/makan/MealsHomeCard";
import { useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { Card, CardHead } from "@/components/main-wam/ui";
import { MyGatherNote } from "@/components/main-wam/titik/MyGatherNote";
import { OfflineBanner, RefreshAt, RetryBanner } from "../Live";
import { CountdownHero } from "./Countdown";
import { HomeCard } from "./HomeCard";
import { NowSlides } from "./NowSlides";
import css from "./beranda.module.css";

/**
 * Beranda (P01/P02; prototipe SC.beranda), the head being the shell's: first the carousel of three (Selesai, Sekarang, Akan datang; the Sekarang one is the gold
 * bracket card; nothing sits above it, not even Kuis live, owner 25 Nov), one contextual
 * card, then the module cards one under the other: Misi (warm), Klasemen (the kelompok as columns, only while open), Jejak karbon (green),
 * Momen (photos, the Mozaik as its lower part), and the neutral Sekitar hotel. They share the head row (HomeHead); what is under it is each card's own. Before the first day (H-minus, FigCraft 7672) one KV card
 * with the count and Persiapan berangkat inside it (owner 24 Dec 2026) takes the slide's place, the card Dresscode dan bawaan right after; the rest stays. Other areas come in as slots, already rendered by the page. The pegasus watermark sits behind.
 */
export function BerandaScreen({ data, serverNow, since, slots, live = true, forceOffline }: {
  data: HomeData;
  /** The server's clock when it was read (the countdown keeps counting from it). */
  serverNow: string;
  /** "07.38": when the data was read, for the offline banner. */
  since: string;
  /** `navigator`: Navigator WAM's shortcuts (Cemilan, Bantu isi jejak karbon), in Misi's place; a Navigator has no misi, klasemen or mozaik. */
  slots: { absen?: ReactNode; momen?: ReactNode; carbon?: ReactNode; misi?: ReactNode; klasemen?: ReactNode; peta?: ReactNode; navigator?: ReactNode;
    /** Kiriman spesial (23 Dec 2026): the Undangan Award Night or WAM Wrapped card, first on the page until opened. */
    special?: ReactNode;
    /** Before the first day: the card Dresscode dan bawaan right after the countdown card. */
    dresscode?: ReactNode };
  /** Refresh by itself when a card changes (off in previews, where time stands still). */
  live?: boolean;
  forceOffline?: boolean;
}) {
  const t = useT();
  return <ScreenContent>
    <OfflineBanner since={since} force={forceOffline} />
    {data.failed && <RetryBanner>{t("peserta.live.agendaFailed")}</RetryBanner>}
    {slots.special}
    {!data.migrated
      ? <Card as="article"><CardHead icon={<Hourglass />} title={t("peserta.waiting.title")} sub={t("peserta.waiting.home")} /></Card>
      : data.countdown
        ? <><CountdownHero countdown={data.countdown} />{slots.dresscode}</>
        : !data.failed && <NowSlides data={data} absen={slots.absen} serverNow={serverNow} />}
    {/* Without a session's card (before the first day, the day done) the absen says it here. */}
    {data.migrated && !data.failed && (data.countdown || data.now.kind !== "sesi") && <MyGatherNote mine={data.gather ?? null} />}
    {data.card && <HomeCard card={data.card} serverNow={serverNow} />}
    {data.meals && <MealsHomeCard meals={data.meals} />}
    {/* Pilihan peserta (21c): open choices that reached me, unanswered first (the server sends at most 3). */}
    {(data.choices ?? []).map(choice => <ChoiceHomeCard key={choice.id} choice={choice} />)}
    {slots.navigator}
    {slots.misi}
    {slots.klasemen}
    {/* Jejak karbon and Momen; the wrapper goes when both are off. */}
    <div className={css.pair}>{slots.carbon}{slots.momen}</div>
    {/* Sekitar hotel (module Peta): a neutral card, last, so it adds no colour or noise above. */}
    {slots.peta}
    {live && <RefreshAt at={data.refreshAt} serverNow={serverNow} />}
  </ScreenContent>;
}
