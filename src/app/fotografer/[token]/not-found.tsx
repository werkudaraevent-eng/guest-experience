import type { Metadata } from "next";
import { InvalidLink } from "@/components/main-wam/fotografer/InvalidLink";
import { LangProvider } from "@/components/main-wam/i18n";
import { MainWamTheme } from "@/components/main-wam/theme";
import { translator } from "@/lib/main-wam/i18n";
import { mainWamThemeInput } from "@/lib/server/main-wam/theme";

export const metadata: Metadata = { title: "Tautan tidak berlaku", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** "Tautan tidak berlaku": the same calm page for every link that cannot be used (the 404 status stays, the words say nothing more). Indonesian, like the portal. */
export default async function PortalNotFound() {
  const theme = await mainWamThemeInput().then(input => ({ ...input, images: null })).catch(() => null);
  return <MainWamTheme theme={theme} mode="system"><LangProvider lang="id"><InvalidLink t={translator("id")} /></LangProvider></MainWamTheme>;
}
