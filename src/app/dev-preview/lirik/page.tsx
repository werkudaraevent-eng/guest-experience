import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LyricsPlayer } from "@/components/tv/lirik/LyricsPlayer";
import { wishFonts } from "@/components/wishing/font";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lirik lagu · pratinjau", robots: { index: false } };

/** Prototype (10 Dec 2026): the main-screen lyrics with neutral sample lines and no audio (the operator moves the lines). */
export default function DevLyricsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const lines = ["Baris pertama lagu contoh", "Baris kedua yang sedikit lebih panjang dari yang pertama", "Baris ketiga", "", "Bait kedua dimulai di sini", "Baris terakhir contoh untuk melihat tampilan"].map(text => ({ text, at: null }));
  return <div className={wishFonts}><LyricsPlayer song={{ id: "00000000-0000-4000-8000-000000000000", title: "Lagu Contoh", artist: "Paduan Suara Werkudara", lines, duration: null, hasAudio: false }} /></div>;
}
