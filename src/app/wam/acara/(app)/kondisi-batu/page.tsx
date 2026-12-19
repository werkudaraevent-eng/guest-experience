import { KondisiBatuScreen, type WeatherView } from "@/components/main-wam/peserta/cuaca/KondisiBatuScreen";
import { SAMPLE_WEATHER_BATU } from "@/lib/main-wam/sample-v2";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kondisi Batu · WAM", robots: { index: false } };

export default async function KondisiBatuPage() {
  const { settings } = await requireMainWamPage("/wam2026/kondisi-batu");
  let data: WeatherView = { ...SAMPLE_WEATHER_BATU, hourly: [...SAMPLE_WEATHER_BATU.hourly], source: "contoh" };
  if (!settings.moduleConfig.demo) {
    try {
      const url = "https://api.open-meteo.com/v1/forecast?latitude=-7.8700&longitude=112.5240&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=Asia%2FJakarta&forecast_days=1";
      const res = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const json = await res.json();
        const code = Number(json.current?.weather_code ?? 2);
        const condition = code === 0 ? "Cerah" : code <= 2 ? "Berawan ringan" : code === 3 ? "Mendung" : code >= 51 ? "Hujan ringan" : "Berawan";
        const times: string[] = json.hourly?.time ?? [];
        const hourly = times.slice(7, 22).filter((_, idx) => idx % 2 === 0).map((iso, i) => {
          const idx = 7 + i * 2;
          return {
            time: `${iso.slice(11, 13)}.00`,
            temp: Math.round(json.hourly?.temperature_2m?.[idx] ?? 21),
            condition,
            rainPct: Math.round(json.hourly?.precipitation_probability?.[idx] ?? 20),
          };
        });
        data = {
          location: "Kota Batu",
          currentTemp: Math.round(json.current?.temperature_2m ?? 21),
          condition,
          low: Math.round(json.daily?.temperature_2m_min?.[0] ?? 18),
          high: Math.round(json.daily?.temperature_2m_max?.[0] ?? 25),
          humidity: Math.round(json.current?.relative_humidity_2m ?? 78),
          windKmh: Math.round(json.current?.wind_speed_10m ?? 11),
          uvIndex: Math.round(json.daily?.uv_index_max?.[0] ?? 6),
          sunrise: String(json.daily?.sunrise?.[0] ?? "").slice(11, 16).replace(":", ".") || "05.18",
          sunset: String(json.daily?.sunset?.[0] ?? "").slice(11, 16).replace(":", ".") || "17.48",
          updatedAt: new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()).replace(":", "."),
          source: "live",
          hourly: hourly.length ? hourly : [...SAMPLE_WEATHER_BATU.hourly],
        };
      }
    } catch {
      /* fallback ke data contoh */
    }
  }
  return <KondisiBatuScreen data={data} />;
}
