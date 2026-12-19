import { NextResponse } from "next/server";
import { SAMPLE_WEATHER_BATU } from "@/lib/main-wam/sample-v2";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

type CacheEntry = { at: number; payload: typeof SAMPLE_WEATHER_BATU & { source: "live" | "contoh" } };
let weatherCache: CacheEntry | null = null;
const TTL_MS = 15 * 60 * 1000;

function wmoText(code: number): string {
  if (code === 0) return "Cerah";
  if (code <= 2) return "Berawan ringan";
  if (code === 3) return "Mendung";
  if (code >= 51 && code <= 67) return "Hujan ringan";
  if (code >= 80 && code <= 82) return "Hujan sedang";
  if (code >= 95) return "Hujan petir";
  return "Berawan";
}

export async function GET() {
  const gate = await requireMainWamApi();
  if (gate instanceof NextResponse) return gate;

  if (weatherCache && Date.now() - weatherCache.at < TTL_MS) {
    return NextResponse.json(weatherCache.payload);
  }

  try {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=-7.8700&longitude=112.5240&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=Asia%2FJakarta&forecast_days=1";
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const nowTime = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()).replace(":", ".");
    const hourlyTimes: string[] = json.hourly?.time ?? [];
    const hourly = hourlyTimes.slice(7, 22).filter((_, idx) => idx % 2 === 0).map((iso: string, i: number) => {
      const idx = 7 + i * 2;
      return {
        time: `${iso.slice(11, 13)}.00`,
        temp: Math.round(json.hourly?.temperature_2m?.[idx] ?? 21),
        condition: wmoText(Number(json.hourly?.weather_code?.[idx] ?? 2)),
        rainPct: Math.round(json.hourly?.precipitation_probability?.[idx] ?? 20),
      };
    });
    const payload = {
      location: "Kota Batu",
      currentTemp: Math.round(json.current?.temperature_2m ?? 21),
      condition: wmoText(Number(json.current?.weather_code ?? 2)),
      code: Number(json.current?.weather_code ?? 2),
      low: Math.round(json.daily?.temperature_2m_min?.[0] ?? 18),
      high: Math.round(json.daily?.temperature_2m_max?.[0] ?? 25),
      humidity: Math.round(json.current?.relative_humidity_2m ?? 78),
      windKmh: Math.round(json.current?.wind_speed_10m ?? 11),
      uvIndex: Math.round(json.daily?.uv_index_max?.[0] ?? 6),
      sunrise: String(json.daily?.sunrise?.[0] ?? "").slice(11, 16).replace(":", ".") || "05.18",
      sunset: String(json.daily?.sunset?.[0] ?? "").slice(11, 16).replace(":", ".") || "17.48",
      updatedAt: nowTime,
      source: "live" as const,
      hourly: hourly.length ? hourly : [...SAMPLE_WEATHER_BATU.hourly],
    };
    weatherCache = { at: Date.now(), payload: payload as unknown as CacheEntry["payload"] };
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ ...SAMPLE_WEATHER_BATU, source: "contoh" as const });
  }
}
