import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { LayarTv } from "@/components/main-wam/layar/LayarTv";
import { MainWamTheme, PAGE_COLORS } from "@/components/main-wam/theme";
import { byJourney } from "@/lib/app-metadata";
import { isLayarGame, LAYAR_TITLES } from "@/lib/main-wam/layar";
import { layarApi } from "@/lib/routes";
import { layarScreen } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: PAGE_COLORS.dark };

type Props = { params: Promise<{ key: string; game: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game } = await params;
  const title = `${isLayarGame(game) ? LAYAR_TITLES[game] : "Layar TV"} · WAM 2026`;
  const description = "Layar besar game Werkudara Annual Meeting.";
  return {
    title: { absolute: title },
    description,
    applicationName: "Layar WAM 2026",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    openGraph: { title, description, siteName: byJourney("Layar WAM 2026"), type: "website", locale: "id_ID" },
  };
}

/**
 * A game's big screen (TV, projector, LED): /layar/{key}/{game}, no sign-in. The key in the address is the secret; a
 * wrong or replaced key, or WAM 2026 switched off, is "not found". It keeps itself fresh through GET /api/layar.
 */
export default async function LayarPage({ params }: Props) {
  const { key, game } = await params;
  const view = await layarScreen(key, game).catch(() => null);
  if (!view) notFound();
  return <MainWamTheme mode="dark"><LayarTv initial={view} feedUrl={layarApi(key, game)} /></MainWamTheme>;
}
