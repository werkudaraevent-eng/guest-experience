"use client";

import { MapPin } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Banner } from "@/components/main-wam/ui";
import { hhmm } from "@/lib/main-wam/peserta/format";
import type { MyGather } from "@/lib/main-wam/titik";

/** Asks GatherWatch, which sits in the frame, for the explanation and a reading. */
export const GATHER_ASK = "mw-titik-absen";
export const askGather = () => { window.dispatchEvent(new Event(GATHER_ASK)); };

/** The words for a session: absen is open and waits for me, or when I was recorded. */
export function useGatherWords() {
  const t = useT();
  const { lang } = useLang();
  return (mine: MyGather) => (mine.arrivedAt ? t("titik.session.done", { time: hhmm(mine.arrivedAt, lang), name: mine.name }) : t("titik.session.open", { name: mine.name }));
}

/** On Detail sesi, and on Beranda while no session's card is there: the same line as the Sekarang card's foot. */
export function MyGatherNote({ mine }: { mine: MyGather | null }) {
  const t = useT();
  const words = useGatherWords();
  if (!mine) return null;
  return mine.arrivedAt ? <Banner tone="success" title={words(mine)} /> : <Banner tone="info" icon={<MapPin />} title={words(mine)} action={{ label: t("titik.session.now"), onClick: askGather }} />;
}
