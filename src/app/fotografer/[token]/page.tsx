import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Portal } from "@/components/main-wam/fotografer/Portal";
import { LangProvider } from "@/components/main-wam/i18n";
import { MainWamTheme } from "@/components/main-wam/theme";
import { isSupabaseConfigured } from "@/lib/server/config";
import { authorizeLinkForPage, portalState } from "@/lib/server/main-wam/fotografer/portal";
import { mainWamThemeInput } from "@/lib/server/main-wam/theme";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unggah foto · WAM 2026", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ token: string }> };

/**
 * The photographers' upload page, served at /wam2026/fotografer/<link> (a rewrite in next.config.ts): no sign-in, no Main WAM
 * gate, no app frame, noindex, no referrer. The link in the address is the secret; any reason it may not be used (wrong, unknown,
 * revoked, expired, not set up yet) is the same calm 404 page (not-found.tsx: "Tautan tidak berlaku"), telling nothing more.
 * Always Indonesian, whatever language the app has on this device (owner, 2 Jan 2027: "tidak perlu ada bahasa disini").
 * Main WAM's theme without its pictures (this page is public), light or dark as the device is.
 */
export default async function PhotographerPortalPage({ params }: Props) {
  const { token } = await params;
  if (!isSupabaseConfigured()) notFound();
  const photographer = await authorizeLinkForPage(token, await headers());
  if (!photographer) notFound();
  const [state, theme] = await Promise.all([
    portalState(photographer, "id").catch(() => null),
    mainWamThemeInput().then(input => ({ ...input, images: null })).catch(() => null),
  ]);
  if (!state) notFound();
  return <MainWamTheme theme={theme} mode="system"><LangProvider lang="id"><Portal link={token} state={state} /></LangProvider></MainWamTheme>;
}
