import { KondisiBatuScreen } from "@/components/main-wam/peserta/cuaca/KondisiBatuScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { readBatuWeather } from "@/lib/server/main-wam/weather-batu";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kondisi Batu · WAM", robots: { index: false } };

export default async function KondisiBatuPage() {
  const { settings } = await requireMainWamPage("/wam2026/kondisi-batu");
  const data = await readBatuWeather(!!settings.moduleConfig.demo);
  return <KeepScreen><KondisiBatuScreen data={data} /></KeepScreen>;
}
