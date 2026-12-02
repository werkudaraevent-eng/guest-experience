import type { MessageKey } from "@/lib/main-wam/i18n";
import type { InstallBrowser, InstallDevice } from "@/lib/pra-wam/install";
import type { PushDiagnosis } from "@/lib/pra-wam/push";

/*
 * Pengaturan → Notifikasi: the device line ("iPhone · iOS 17.2 · Safari") and, only when this device
 * cannot take notifications, the ONE message that says why and what to do (KONTRAK §9 #45). A device
 * that can gets no warning at all. Pure.
 */

const DEVICE_NAMES: Record<PushDiagnosis["os"], string | null> = { iphone: "iPhone", ipad: "iPad", android: null, mac: "Mac", windows: "Windows", linux: "Linux", other: null };

/** What the system is called in the messages ("iOS", "iPadOS"). */
export const iosName = (diagnosis: Pick<PushDiagnosis, "os">): "iOS" | "iPadOS" => (diagnosis.os === "ipad" ? "iPadOS" : "iOS");

/** The parts of the device line, in order: device, system and version when known, browser when known. `other` names a device the user agent did not recognise. */
export function deviceParts(diagnosis: PushDiagnosis, other: string): string[] {
  const { os, osVersion, browser } = diagnosis;
  const system = os === "iphone" || os === "ipad" ? `${iosName(diagnosis)}${osVersion ? ` ${osVersion}` : ""}` : os === "android" ? `Android${osVersion ? ` ${osVersion}` : ""}` : null;
  return [os === "android" ? null : DEVICE_NAMES[os] ?? other, system, browser || null].filter((part): part is string => !!part);
}

/** The single message for a device that cannot, or null (compatible, or a case Pengaturan already draws: the install steps, "belum siap"). */
export function incompatibility(diagnosis: PushDiagnosis | null): { key: MessageKey; vars: Record<string, string> } | null {
  if (!diagnosis) return null;
  const ios = diagnosis.os === "iphone" || diagnosis.os === "ipad";
  switch (diagnosis.verdict) {
    case "ios-old": return { key: "peserta.diag.iosOld", vars: { os: iosName(diagnosis), version: diagnosis.osVersion ?? "" } };
    case "ios-browser": return { key: "peserta.diag.iosBrowser", vars: { browser: diagnosis.browser } };
    case "in-app": return { key: "peserta.diag.inApp", vars: { browser: diagnosis.browser, target: ios ? "Safari" : "Chrome" } };
    case "browser-old": return { key: "peserta.diag.browserOld", vars: { browser: diagnosis.browser || "Browser" } };
    default: return null;
  }
}

/** The group of causes to show when the closed-app test did not appear. */
export const causeGroup = (diagnosis: Pick<PushDiagnosis, "os"> | null): "ios" | "android" | "desktop" => (diagnosis?.os === "iphone" || diagnosis?.os === "ipad" ? "ios" : diagnosis?.os === "android" ? "android" : "desktop");

/** Which install guide opens first for this device (the guesses of the user agent, from the same reading as the rest). */
export function installGuess(diagnosis: Pick<PushDiagnosis, "os" | "browser">): { device: InstallDevice; browser: InstallBrowser } {
  switch (diagnosis.os) {
    case "iphone": case "ipad": return { device: "iphone", browser: diagnosis.browser === "Chrome" ? "chrome-ios" : "safari" };
    case "android": return { device: "android", browser: diagnosis.browser === "Samsung Internet" ? "samsung" : "chrome-android" };
    default: return { device: "laptop", browser: diagnosis.browser === "Edge" ? "edge" : diagnosis.os === "mac" && diagnosis.browser === "Safari" ? "safari-mac" : "chrome-desktop" };
  }
}
