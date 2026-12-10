import { notFound } from "next/navigation";
import { SessionSongs } from "@/components/pra-wam/SessionSongs";
import base from "@/components/pra-wam/pra-wam.module.css";

export const dynamic = "force-dynamic";

/** Lirik lagu on Detail sesi (10 Dec 2026), with neutral sample lines. ?tema=terang for the light theme, ?tampilan=natal|werkudara|dream. */
export default async function DevSessionSongsPage({ searchParams }: { searchParams: Promise<{ tema?: string; tampilan?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { tema, tampilan } = await searchParams;
  const songs = [
    { id: "lagu-1", title: "Lagu Contoh Pertama", by: "Paduan suara", lyrics: "Baris pertama bait satu\nBaris kedua yang sedikit lebih panjang dari baris pertama\nBaris ketiga\n\nBait kedua dimulai di sini\nBaris terakhir lagu contoh" },
    { id: "lagu-2", title: "Lagu Contoh Kedua dengan Judul yang Cukup Panjang untuk Dicoba", by: "", lyrics: "Satu baris saja\n\nDan satu bait lagi" },
  ];
  return <div data-wam-look={tampilan === "werkudara" || tampilan === "dream" ? tampilan : "natal"} data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <div className={base.app} style={{ minHeight: "100vh", padding: 20, maxWidth: 480, margin: "0 auto" }}><SessionSongs songs={songs} /></div>
  </div>;
}
