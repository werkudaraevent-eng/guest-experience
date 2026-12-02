import { z } from "zod";

/*
 * Notifikasi di HP (8 Nov 2026), the parts the browser and the server share: what a phone sends
 * when it turns notifications on, and what this browser can do. Web Push works on Android and
 * desktop browsers; on iPhone only from iOS 16.4 and only when WAM is opened from its home-screen
 * icon, not in Safari.
 */

export const pushSubscriptionSchema = z.object({
  subscription: z.object({
    endpoint: z.url().max(2000),
    keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
  }),
  device: z.string().trim().max(120).default(""),
});
export const pushEndpointSchema = z.object({ endpoint: z.url().max(2000) });

/**
 * What a notification carries to the phone: shown as is, and opened at `url` when tapped. `tag`:
 * a notification with the same tag replaces the older one (and rings again) instead of stacking.
 * `kind` (a NoteKind or "tes") only tells the service worker how it should feel: the vibration and
 * the optional action button (public/wam/sw.js).
 */
export type PushPayload = { title: string; body: string; url: string; tag?: string; kind?: string };

/**
 * How the push service should treat one send (Web Push headers): `ttl` seconds it may wait for a phone
 * that is off before dropping the message; `urgency` "high" wakes a sleeping phone (Android Doze),
 * "normal" may wait for it to wake. Without it: 12 hours, high (what every sender had before).
 */
export type PushDelivery = { ttl?: number; urgency?: "very-low" | "low" | "normal" | "high" };
export const DEFAULT_PUSH_DELIVERY = { ttl: 12 * 60 * 60, urgency: "high" } as const satisfies PushDelivery;

/*
 * Which notifications reach the phone (8 Nov 2026), so it never turns into spam, leaders included.
 * Every notification stays in the bell (Notifikasi); only these topics may also push, each person
 * can switch them in Pengaturan (except Pengumuman), and the quiet ones wait for the bell at night.
 *   pengumuman       from panitia, to everyone it names: always pushed, cannot be switched off
 *   hod              Meeting HOD: invited, moved, rejected, cancelled, scheduled (needs an answer)
 *   forum            sessions panitia publish, move or cancel (forum, pleno, ...)
 *   booking_penting  a room booking you are in moved or cancelled, starting within 24 hours
 *   booking_baru     you were tagged in a new room booking: off by default, the bell only
 *   permintaan       the answer to your schedule change request
 *   kuesioner        the questionnaire reminder
 * A booking moved or cancelled more than 24 hours ahead is not pushed (topic null): the bell has it.
 */
export const PUSH_TOPICS = ["pengumuman", "hod", "forum", "booking_penting", "booking_baru", "permintaan", "kuesioner"] as const;
export type PushTopic = (typeof PUSH_TOPICS)[number];
/** `only: "hod"`: shown in Pengaturan only to a HOD (nobody else is ever invited to a Meeting HOD). */
export const pushTopicInfo: Record<PushTopic, { label: string; hint: string; on: boolean; locked?: boolean; quiet: boolean; only?: "hod" }> = {
  pengumuman: { label: "Pengumuman panitia", hint: "Info resmi dari panitia. Selalu dikirim.", on: true, locked: true, quiet: false },
  hod: { label: "Meeting HOD", hint: "Undangan yang perlu kamu jawab, juga saat jadwalnya pindah atau batal.", on: true, quiet: false, only: "hod" },
  forum: { label: "Sesi dari panitia", hint: "Forum atau sesi baru untukmu, juga saat jadwalnya pindah atau batal.", on: true, quiet: true },
  booking_penting: { label: "Booking berubah mendadak", hint: "Booking ruang yang kamu ikuti pindah atau batal, kurang dari 24 jam sebelum mulai.", on: true, quiet: false },
  booking_baru: { label: "Undangan booking baru", hint: "Saat seseorang mengajakmu ke booking ruang. Bawaannya mati: cukup di lonceng.", on: false, quiet: true },
  permintaan: { label: "Jawaban permintaan jadwal", hint: "Saat panitia menyetujui atau menolak permintaan ganti jadwalmu.", on: true, quiet: true },
  kuesioner: { label: "Pengingat kuesioner", hint: "Pengingat dari HR selama kuesionermu belum selesai.", on: true, quiet: true },
};
/** A person's own choices (topic → on/off); a topic not in it follows its default. */
export type PushPrefs = Partial<Record<PushTopic, boolean>>;
// Partial: a save may carry one topic (the switch that was flipped); unknown topics are refused.
export const pushPrefsSchema = z.object({ prefs: z.partialRecord(z.enum(PUSH_TOPICS), z.boolean()) }).strict();

/** Every topic with what applies for this person: their choice, else the default; a locked one is always on. */
export function resolvePrefs(prefs: PushPrefs | null | undefined): Record<PushTopic, boolean> {
  return Object.fromEntries(PUSH_TOPICS.map(topic => [topic, pushTopicInfo[topic].locked ? true : prefs?.[topic] ?? pushTopicInfo[topic].on])) as Record<PushTopic, boolean>;
}

/** Quiet hours, 21.00 to 06.00 WIB: the quiet topics are not pushed then (the bell still has them). */
export function inQuietHours(now: Date): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(now));
  return hour >= 21 || hour < 6;
}

/** Whether a notification of this topic goes to this person's phone now. A null topic never does. */
export function shouldPush(topic: PushTopic | null, prefs: PushPrefs | null | undefined, now: Date): boolean {
  if (!topic) return false;
  if (!resolvePrefs(prefs)[topic]) return false;
  return !(pushTopicInfo[topic].quiet && inQuietHours(now));
}

/** A room booking's change as a topic: new is booking_baru; moved or cancelled within 24 hours is booking_penting; later, none. */
export function bookingTopic(change: "terbit" | "berubah" | "batal", startsAt: string, now: Date): PushTopic | null {
  if (change === "terbit") return "booking_baru";
  return Date.parse(startsAt) - now.getTime() <= 24 * 60 * 60 * 1000 ? "booking_penting" : null;
}

/** The VAPID public key (base64url) as the bytes PushManager.subscribe wants. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export type PushSupport = "ok" | "ios-install" | "unsupported";

/** Whether this browser can take notifications; an iPhone in Safari must open WAM from its icon first. */
export function pushSupport(env: { userAgent: string; standalone: boolean; hasPush: boolean }): PushSupport {
  const ios = /iPhone|iPad|iPod/.test(env.userAgent);
  if (ios && !env.standalone) return "ios-install";
  return env.hasPush ? "ok" : "unsupported";
}

/*
 * What this device can do about Web Push, and the one reason when it cannot (KONTRAK §9 #45, "Detail
 * notifikasi" in Pengaturan). Read from the user agent and what the browser has; a guess the person
 * can see and correct (Pengaturan only says something when the device is NOT able):
 *   iOS and iPadOS: Web Push from 16.4, and only for WAM added to the Home Screen (not a Safari tab).
 *     Before iOS 17 only Safari can add to the Home Screen; from 17 Chrome, Firefox and Edge can too.
 *   Android: any Chrome or Samsung Internet that has PushManager; a WebView (in-app browser) has none.
 *   Desktop: Chrome, Edge, Firefox; Safari from 16 (macOS 13).
 *   In-app browsers (Instagram, Facebook, TikTok, Line, WeChat, Google app, an Android WebView) never
 *   take Web Push: the person must open WAM in the real browser first.
 */
export const MIN_IOS = { major: 16, minor: 4 } as const;
export type DeviceOs = "iphone" | "ipad" | "android" | "mac" | "windows" | "linux" | "other";
export type PushVerdict = "ok" | "ios-old" | "ios-install" | "ios-browser" | "in-app" | "browser-old" | "unsupported";
export type PushDiagnosis = {
  os: DeviceOs;
  /** "17.2" for iOS, iPadOS and Android when the user agent says it; null otherwise (a desktop's version is not reliable). */
  osVersion: string | null;
  /** Safari, Chrome, Firefox, Edge, Samsung Internet, or the in-app browser's own name ("Instagram"); "" when unknown. */
  browser: string;
  verdict: PushVerdict;
};

const IN_APP: [RegExp, string][] = [
  [/Instagram/, "Instagram"], [/FBAN|FBAV|FB_IAB/, "Facebook"], [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"], [/Line\//, "LINE"], [/MicroMessenger/, "WeChat"],
  [/Snapchat/, "Snapchat"], [/Twitter/, "X"], [/LinkedInApp/, "LinkedIn"], [/WhatsApp/i, "WhatsApp"], [/GSA\//, "Google"], [/; wv\)/, "WebView"],
];

export function pushDiagnosis(env: { userAgent: string; standalone: boolean; hasPush: boolean; touchPoints?: number }): PushDiagnosis {
  const ua = env.userAgent;
  const inApp = IN_APP.find(([pattern]) => pattern.test(ua))?.[1] ?? null;
  const touchMac = /Macintosh/.test(ua) && (env.touchPoints ?? 0) > 1;
  const ios = /iPhone|iPad|iPod/.test(ua) || touchMac;
  const browser = inApp ?? (/EdgA?\/|EdgiOS/.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "");

  if (ios) {
    // An iPad asking for the desktop site says it is a Mac; its Safari's version is then the iPadOS version.
    const found = ua.match(/OS (\d+)[_.](\d+)/) ?? (touchMac ? ua.match(/Version\/(\d+)\.(\d+)/) : null);
    const major = found ? Number(found[1]) : null;
    const minor = found ? Number(found[2]) : 0;
    const os: DeviceOs = /iPad/.test(ua) || touchMac ? "ipad" : "iphone";
    const osVersion = found ? `${major}.${minor}` : null;
    const old = major !== null && (major < MIN_IOS.major || (major === MIN_IOS.major && minor < MIN_IOS.minor));
    const verdict: PushVerdict = inApp ? "in-app" : old ? "ios-old"
      : !env.standalone ? (browser !== "Safari" && (major ?? 17) < 17 ? "ios-browser" : "ios-install")
        : env.hasPush ? "ok" : "unsupported";
    return { os, osVersion, browser, verdict };
  }
  if (/Android/.test(ua)) {
    const version = ua.match(/Android (\d+(?:\.\d+)?)/)?.[1] ?? null;
    const chrome = Number(ua.match(/Chrome\/(\d+)/)?.[1] ?? 0);
    const verdict: PushVerdict = inApp ? "in-app" : env.hasPush ? "ok" : chrome > 0 && chrome < 80 ? "browser-old" : "unsupported";
    return { os: "android", osVersion: version, browser, verdict };
  }
  const os: DeviceOs = /Windows/.test(ua) ? "windows" : /Macintosh/.test(ua) ? "mac" : /Linux|X11|CrOS/.test(ua) ? "linux" : "other";
  const safariMajor = browser === "Safari" ? Number(ua.match(/Version\/(\d+)/)?.[1] ?? 0) : 0;
  const verdict: PushVerdict = inApp ? "in-app" : env.hasPush ? "ok" : safariMajor > 0 && safariMajor < 16 ? "browser-old" : "unsupported";
  return { os, osVersion: null, browser, verdict };
}

/** A short name for the device in the list of phones ("Android · Chrome"), never more than the browser says. */
export function deviceLabel(userAgent: string): string {
  const os = /iPhone|iPad|iPod/.test(userAgent) ? "iPhone" : /Android/.test(userAgent) ? "Android" : /Windows/.test(userAgent) ? "Windows" : /Mac OS X/.test(userAgent) ? "Mac" : "Perangkat";
  const browser = /EdgA?\//.test(userAgent) ? "Edge" : /SamsungBrowser/.test(userAgent) ? "Samsung Internet" : /Firefox|FxiOS/.test(userAgent) ? "Firefox" : /Chrome|CriOS/.test(userAgent) ? "Chrome" : /Safari/.test(userAgent) ? "Safari" : "";
  return browser ? `${os} · ${browser}` : os;
}
