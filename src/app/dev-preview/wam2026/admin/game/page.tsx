import { notFound } from "next/navigation";
import { PageHeader, PageTabs } from "@/components/console";
import { GameAdmin } from "@/components/admin/wam-acara/game/GameAdmin";
import { mainWamModuleTabs } from "@/components/admin/wam-acara/tabs";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

export default function DevAdminGame() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="game">
    <PageHeader crumbs={wamAcaraCrumbs("game")} title="Game dan WLM" subtitle="Pengelolaan Guess the Spot, Karaoke Night, BNS Bingo Thriller, Jatim Park Time Bank Race, Vote, dan kirim poin WLM." />
    <PageTabs tabs={mainWamModuleTabs} current="game" label="Game dan WLM" />
    <GameAdmin preview />
  </AdminPreviewFrame>;
}
