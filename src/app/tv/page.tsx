import type { Metadata, Viewport } from "next";
import { byJourney } from "@/lib/app-metadata";
import { notFound } from "next/navigation";
import { TvBoard } from "@/components/tv/TvBoard";
import { marcellus } from "@/components/tv/font";
import { wishFonts } from "@/components/wishing/font";
import { fontVars } from "@/components/wellbeing/font";
import { tvHomeApi } from "@/lib/routes";
import { isSupabaseConfigured } from "@/lib/server/config";
import { tvFeed } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";
const TV_DESCRIPTION = "Layar pengumuman dan jadwal ruangan kantor Werkudara Group.";
const TV_PREVIEW = { url: "/tv/opengraph-image", width: 1080, height: 1080, alt: "TV Announcement Werkudara Group" };
export const metadata: Metadata = {
  title: { absolute: "TV Announcement" },
  description: TV_DESCRIPTION,
  applicationName: "TV Announcement",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  openGraph: {
    title: "TV Announcement",
    description: TV_DESCRIPTION,
    siteName: byJourney("TV Announcement"),
    type: "website",
    locale: "id_ID",
    images: [TV_PREVIEW],
  },
  twitter: { card: "summary", title: "TV Announcement", description: TV_DESCRIPTION, images: [TV_PREVIEW.url] },
};
export const viewport: Viewport = { themeColor: "#0a0f2e" };

/**
 * /tv: the one address for every office TV, with no sign-in and no TV named. Every TV plays the
 * same board, so this is enough to put it on a screen; a TV's own address (/tv/lobi) only adds
 * that Admin WAM can tell which TV is on. Open on purpose, like those. Before the TV migration
 * there is nothing to play and the address is "not found".
 */
export default async function TvHomePage() {
  if (!isSupabaseConfigured()) notFound();
  const feed = await tvFeed(tvHomeApi.image).catch(() => null);
  if (!feed) notFound();
  // WLM's type (Plus Jakarta Sans, Barlow Condensed) for the ranking slide and Marcellus for the welcome slide: only fonts a glyph asks for are fetched.
  return <div className={`${fontVars} ${marcellus.variable} ${wishFonts}`} style={{ display: "contents" }}><TvBoard initial={feed} feedUrl={tvHomeApi.feed} /></div>;
}
