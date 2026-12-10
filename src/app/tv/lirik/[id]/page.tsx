import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { LyricsPlayer } from "@/components/tv/lirik/LyricsPlayer";
import { wishFonts } from "@/components/wishing/font";
import { isSupabaseConfigured } from "@/lib/server/config";
import { publicSong } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lirik lagu · Werkudara Group", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * A song's lyrics for the main screen (/tv/lirik/{id}, Christmas 11 Dec 2026): full screen, no admin frame, in the look of
 * "A Thousand Wishes · One Christmas, One Light". Open to anyone with the address; the song's id cannot be guessed.
 */
export default async function LyricsPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) notFound();
  const { id } = await params;
  const song = z.uuid().safeParse(id).success ? await publicSong(id) : null;
  if (!song) notFound();
  return <div className={wishFonts}><LyricsPlayer song={song} /></div>;
}
