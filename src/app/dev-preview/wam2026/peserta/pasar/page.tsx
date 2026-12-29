import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { PasarScreen } from "@/components/main-wam/peserta/pasar/PasarScreen";
import type { PasarSheet } from "@/lib/main-wam/pasar";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

const at = "2027-01-06T01:30:00.000Z";
const SAMPLE: PasarSheet = {
  group: { number: 1, name: "Tim Contoh" },
  answers: {
    "01": { at, text: "Keripik tempe dari Lapak Contoh. Renyah, dan kemasannya masih polos jadi banyak yang bisa dikembangkan." },
    "02": { at, text: "Tempe, tepung beras, bumbu. Tahan dua bulan kalau tertutup rapat." },
    "03": { at, text: "Rp0.000 per bungkus (contoh).\nPlastik bening, label ditempel." },
    "05": { at, text: "Usaha keluarga, dibuat sendiri setiap pagi." },
  },
};

/** The Pasar Loop + AI Lab with sample answers (dev-preview): ?lihat=worksheet, ?varian=kosong none filled, juri only the guide, tutup before the spill; ?lang=en. */
export default async function PreviewPasar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const sheet = params.varian === "juri" ? null : params.varian === "kosong" ? { ...SAMPLE, answers: {} } : SAMPLE;
  return <Frame path={mainWamPath.pasar} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    <PasarScreen initial={sheet} hidden={params.varian === "tutup"} start={params.lihat === "worksheet" ? "worksheet" : "panduan"} />
  </Frame>;
}
