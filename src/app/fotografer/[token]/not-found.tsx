import type { Metadata } from "next";
import { InvalidLink } from "@/components/main-wam/fotografer/InvalidLink";
import { LangProvider } from "@/components/main-wam/i18n";
import { MainWamTheme } from "@/components/main-wam/theme";
import { serverT } from "@/lib/server/main-wam/lang";
import { readLang } from "@/lib/server/main-wam/lang";
import { mainWamThemeInput } from "@/lib/server/main-wam/theme";

export const metadata: Metadata = { title: "Tautan tidak berlaku", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** "Tautan tidak berlaku": the same calm page for every link that cannot be used (the 404 status stays, the words say nothing more). */
export default async function PortalNotFound() {
  const [t, lang, theme] = await Promise.all([serverT(), readLang(), mainWamThemeInput().then(input => ({ ...input, images: null })).catch(() => null)]);
  return <MainWamTheme theme={theme} mode="system"><LangProvider lang={lang}><InvalidLink t={t} /></LangProvider></MainWamTheme>;
}
