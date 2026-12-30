import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { AiLabScreen } from "@/components/main-wam/peserta/ai-lab/AiLabScreen";
import { LAB_HOURS, type LabPhase, type LabView } from "@/lib/main-wam/ai-lab";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

const FILES = [
  { id: "f1", name: "Presentasi Tim Contoh.pptx", size: 8_808_038, by: "Rani", at: "2027-01-06T12:05:00+07:00" },
  { id: "f2", name: "Video_produk_versi_terakhir_untuk_presentasi.mp4", size: 65_325_236, by: "Bima", at: "2027-01-06T12:40:00+07:00" },
];

/** AI Lab with sample files (dev-preview): ?varian=kosong none yet, juri only the description, belum | tutup the hours, unggah an upload under way, rahasia before the spill; ?lang=en. */
export default async function PreviewAiLab({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const phase: LabPhase = params.varian === "belum" || params.varian === "tutup" ? params.varian : "buka";
  const none = params.varian === "kosong" || params.varian === "belum";
  const view: LabView = { hours: LAB_HOURS, phase, storage: true, mine: params.varian === "juri" ? null : { team: "Tim Contoh", files: none ? [] : FILES } };
  return <Frame path={mainWamPath.aiLab} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    <AiLabScreen initial={view} hidden={params.varian === "rahasia"} uploading={params.varian === "unggah" ? { name: "Presentasi Tim Contoh.pptx", share: 0.42 } : null} />
  </Frame>;
}
