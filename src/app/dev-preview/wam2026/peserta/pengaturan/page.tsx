import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { SettingsScreen } from "@/components/main-wam/peserta/saya/SettingsScreen";
import type { ClosedPhase } from "@/components/main-wam/peserta/saya/NotificationPanel";
import type { PushState } from "@/components/main-wam/peserta/usePushDevice";
import { t } from "@/lib/main-wam/i18n";
import { contactLinks } from "@/lib/main-wam/peserta/contact";
import { samplePeople } from "@/lib/main-wam/sample";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";
const STATES: PushState[] = ["on", "off", "denied", "ios-install", "ios-old", "in-app", "browser-old", "unsupported", "not-ready", "checking"];
/** ?ua=… pretends to be a device (a user agent, a made-up version of it) so Pengaturan can say what it says there. */
const SAFARI = (os: string, version: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`;
const HOME = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`;
const DEVICES: Record<string, { ua: string; hp: PushState }> = {
  "ios15": { ua: SAFARI("15_7", "15.7"), hp: "ios-old" },
  "ios163": { ua: SAFARI("16_3", "16.3"), hp: "ios-old" },
  "ios164-safari": { ua: SAFARI("16_4", "16.4"), hp: "ios-install" },
  "ios17-safari": { ua: SAFARI("17_4", "17.4"), hp: "ios-install" },
  "ios17-ikon": { ua: HOME("17_4"), hp: "off" },
  "ios17-aktif": { ua: HOME("17_4"), hp: "on" },
  "ios16-chrome": { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1", hp: "ios-install" },
  "instagram": { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 Instagram 320.0.0.12.109", hp: "in-app" },
  "whatsapp-android": { ua: "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36", hp: "in-app" },
  "android": { ua: "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36", hp: "on" },
  "android-lama": { ua: "Mozilla/5.0 (Linux; Android 6.0; Nexus 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.80 Mobile Safari/537.36", hp: "browser-old" },
  "windows": { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36", hp: "on" },
};
/** The device a bare ?hp=… state is shown on. */
const DEFAULT_DEVICE: Partial<Record<PushState, string>> = { "ios-old": "ios15", "ios-install": "ios17-safari", "in-app": "instagram", "browser-old": "android-lama" };
const closedPhase = (name: string | undefined): ClosedPhase | undefined => (name === "hitung" ? { step: "counting", endsAt: Date.now() + 12_000 } : name === "tanya" ? { step: "asked" } : name === "ya" ? { step: "yes" } : name === "tidak" ? { step: "no" } : undefined);
const PANELS = ["notifikasi", "pasang", "password", "panitia"] as const;

/**
 * S02 Pengaturan (dev-preview): ?hp=on|off|denied|ios-install|ios-old|in-app|browser-old|unsupported|not-ready|checking, ?perangkat=ios15|ios163|ios164-safari|ios17-safari|ios17-ikon|ios17-aktif|ios16-chrome|instagram|whatsapp-android|android|android-lama|windows (its own state, as that device is), ?tes=hitung|tanya|ya|tidak (the closed-app test), ?buka=notifikasi|pasang|password|panitia,
 * ?terpasang=1 (opened from the home screen), ?peran=bod (Akses MCP), ?kontak=tanpa (no panitia contact).
 */
export default async function PreviewSettings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const lang = previewLang(params);
  const named = DEVICES[params.perangkat ?? ""];
  const push = STATES.find(state => state === params.hp) ?? named?.hp ?? "on";
  const device = named ?? DEVICES[DEFAULT_DEVICE[push] ?? "android"];
  const open = PANELS.find(panel => panel === params.buka);
  const help = params.kontak === "tanpa" ? null : { id: samplePeople.putri.id, name: "Putri", role: t(lang, "peserta.contact.committee"), photo: null, ...contactLinks("0800-0000-0002") };
  return <Frame path={mainWamPath.settings} peran={params.peran} now={previewTime({ waktu: "pemaparan" })} lang={lang}>
    <SettingsScreen version="0.1.0" help={help} mcp={params.peran === "bod"} preview={{ push, open, installed: params.terpasang === "1", ua: device.ua, closed: closedPhase(params.tes) }} />
  </Frame>;
}
