import { describe, expect, it } from "vitest";
import { bookingTopic, deviceLabel, inQuietHours, keyBytes, PUSH_TOPICS, pushPrefsSchema, pushDiagnosis, pushSubscriptionSchema, pushSupport, pushTopicInfo, resolvePrefs, shouldPush } from "./push";

describe("which notifications reach the phone", () => {
  // 10.00 WIB and 22.00 WIB (= 15.00Z) on 9 Nov 2026.
  const day = new Date("2026-11-09T03:00:00Z");
  const night = new Date("2026-11-09T15:00:00Z");

  it("describes every topic", () => {
    expect(Object.keys(pushTopicInfo).sort()).toEqual([...PUSH_TOPICS].sort());
  });

  it("follows the defaults, the person's choices, and keeps Pengumuman on", () => {
    expect(resolvePrefs(null)).toEqual({ pengumuman: true, hod: true, forum: true, booking_penting: true, booking_baru: false, permintaan: true, kuesioner: true });
    expect(resolvePrefs({ forum: false, booking_baru: true, pengumuman: false })).toMatchObject({ forum: false, booking_baru: true, pengumuman: true, hod: true });
  });

  it("has quiet hours from 21.00 to 06.00 WIB", () => {
    expect(inQuietHours(new Date("2026-11-09T13:59:00Z"))).toBe(false); // 20.59
    expect(inQuietHours(new Date("2026-11-09T14:00:00Z"))).toBe(true); // 21.00
    expect(inQuietHours(new Date("2026-11-09T22:59:00Z"))).toBe(true); // 05.59
    expect(inQuietHours(new Date("2026-11-09T23:00:00Z"))).toBe(false); // 06.00
  });

  it("pushes a quiet topic by day only, an urgent one at any hour, and never a null topic", () => {
    expect(shouldPush("forum", null, day)).toBe(true);
    expect(shouldPush("forum", null, night)).toBe(false);
    expect(shouldPush("hod", null, night)).toBe(true);
    expect(shouldPush("booking_penting", null, night)).toBe(true);
    expect(shouldPush("pengumuman", { pengumuman: false }, night)).toBe(true);
    expect(shouldPush("hod", { hod: false }, day)).toBe(false);
    expect(shouldPush("booking_baru", null, day)).toBe(false);
    expect(shouldPush("booking_baru", { booking_baru: true }, day)).toBe(true);
    expect(shouldPush(null, null, day)).toBe(false);
  });

  it("pushes a booking change only within 24 hours of its start", () => {
    const now = new Date("2026-11-09T03:00:00Z");
    expect(bookingTopic("terbit", "2026-12-01T03:00:00Z", now)).toBe("booking_baru");
    expect(bookingTopic("berubah", "2026-11-10T03:00:00Z", now)).toBe("booking_penting");
    expect(bookingTopic("batal", "2026-11-10T03:00:01Z", now)).toBeNull();
    expect(bookingTopic("batal", "2026-11-09T05:00:00Z", now)).toBe("booking_penting");
  });

  // A save may carry one topic (the switch flipped) or all of them; nothing unknown.
  it("accepts one choice or all of them, and nothing else", () => {
    const all = resolvePrefs({ forum: false });
    expect(pushPrefsSchema.parse({ prefs: all }).prefs).toEqual(all);
    expect(pushPrefsSchema.parse({ prefs: { forum: false } }).prefs).toEqual({ forum: false });
    expect(pushPrefsSchema.safeParse({ prefs: { ...all, lainnya: true } }).success).toBe(false);
    expect(pushPrefsSchema.safeParse({ prefs: { ...all, forum: "off" } }).success).toBe(false);
  });
});

describe("Notifikasi di HP", () => {
  it("turns the base64url key into its bytes", () => {
    expect([...keyBytes("AQID_-8")]).toEqual([1, 2, 3, 255, 239]);
  });

  it("asks an iPhone in Safari to open WAM from its icon first", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1";
    expect(pushSupport({ userAgent: iphone, standalone: false, hasPush: false })).toBe("ios-install");
    expect(pushSupport({ userAgent: iphone, standalone: true, hasPush: true })).toBe("ok");
    expect(pushSupport({ userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130", standalone: false, hasPush: true })).toBe("ok");
    expect(pushSupport({ userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130", standalone: false, hasPush: false })).toBe("unsupported");
  });

  it("names the device by system and browser", () => {
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36")).toBe("Android · Chrome");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1")).toBe("iPhone · Safari");
  });

  it("accepts what a browser's subscription.toJSON() gives, and nothing without keys", () => {
    const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/abc123", expirationTime: null, keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } };
    expect(pushSubscriptionSchema.parse({ subscription, device: "Android · Chrome" }).subscription.endpoint).toBe(subscription.endpoint);
    expect(pushSubscriptionSchema.safeParse({ subscription: { endpoint: subscription.endpoint } }).success).toBe(false);
  });
});

describe("pushDiagnosis: what this device can do about Web Push, and the one reason when it cannot", () => {
  const iphone = (os: string, tail = "Version/17.4 Mobile/15E148 Safari/604.1") => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tail}`;
  const homeScreen = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`;
  const diagnose = (userAgent: string, standalone = false, hasPush = true, touchPoints = 0) => pushDiagnosis({ userAgent, standalone, hasPush, touchPoints });

  it("iOS 15 and 16.3 cannot, whether opened from the icon or not, and say which version", () => {
    expect(diagnose(iphone("15_7"), false, false)).toMatchObject({ os: "iphone", osVersion: "15.7", browser: "Safari", verdict: "ios-old" });
    expect(diagnose(homeScreen("15_7"), true, false)).toMatchObject({ osVersion: "15.7", verdict: "ios-old" });
    expect(diagnose(iphone("16_3", "Version/16.3 Mobile/15E148 Safari/604.1"), false, false)).toMatchObject({ osVersion: "16.3", verdict: "ios-old" });
  });

  it("iOS 16.4 and newer: a Safari tab must be added to the Home Screen first; from the icon it is fine", () => {
    expect(diagnose(iphone("16_4", "Version/16.4 Mobile/15E148 Safari/604.1"), false, false)).toMatchObject({ osVersion: "16.4", verdict: "ios-install" });
    expect(diagnose(homeScreen("16_4"), true, true)).toMatchObject({ osVersion: "16.4", verdict: "ok" });
    expect(diagnose(iphone("17_4"), false, false)).toMatchObject({ osVersion: "17.4", verdict: "ios-install" });
    expect(diagnose(homeScreen("17_4"), true, true)).toMatchObject({ verdict: "ok" });
  });

  it("a Chrome or Firefox tab on iOS below 17 cannot add to the Home Screen: Safari is needed; from 17 it can", () => {
    const chrome = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1`;
    expect(diagnose(chrome("16_6"))).toMatchObject({ browser: "Chrome", verdict: "ios-browser" });
    expect(diagnose(chrome("17_2"))).toMatchObject({ browser: "Chrome", verdict: "ios-install" });
  });

  it("an iPad that asks for the desktop site is a Mac with a touch screen; its Safari version is the iPadOS version", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15";
    expect(diagnose(mac, false, true, 5)).toMatchObject({ os: "ipad", osVersion: "17.2", verdict: "ios-install" });
    expect(diagnose(mac, false, true, 0)).toMatchObject({ os: "mac", osVersion: null, verdict: "ok" });
  });

  it("Android Chrome and Samsung Internet are fine; an old Chrome without PushManager is told to update", () => {
    const chrome = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
    expect(diagnose(chrome)).toEqual({ os: "android", osVersion: "14", browser: "Chrome", verdict: "ok" });
    expect(diagnose("Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36")).toMatchObject({ browser: "Samsung Internet", verdict: "ok" });
    expect(diagnose("Mozilla/5.0 (Linux; Android 6.0; Nexus 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.80 Mobile Safari/537.36", false, false)).toMatchObject({ osVersion: "6.0", verdict: "browser-old" });
  });

  it("a browser inside Instagram, Facebook, TikTok, WhatsApp, LINE or an Android WebView cannot, and is named", () => {
    const instagram = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 Instagram 320.0.0.12.109";
    expect(diagnose(instagram)).toMatchObject({ browser: "Instagram", verdict: "in-app" });
    expect(diagnose("Mozilla/5.0 (Linux; Android 13; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/450.0]", false, false)).toMatchObject({ browser: "Facebook", verdict: "in-app" });
    expect(diagnose("Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36", false, false)).toMatchObject({ browser: "WebView", verdict: "in-app" });
    expect(diagnose("WhatsApp/2.23 Mozilla/5.0 (Linux; Android 12) Chrome/110 Mobile", false, false)).toMatchObject({ browser: "WhatsApp", verdict: "in-app" });
    // Even an old iOS in an in-app browser: the first thing to do is to leave it.
    expect(diagnose(instagram.replace("17_2", "15_5"))).toMatchObject({ verdict: "in-app" });
  });

  it("desktop Chrome, Edge, Firefox and Safari 16 or newer are fine; Safari 15 and a browser without PushManager are not", () => {
    const win = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
    expect(diagnose(win)).toEqual({ os: "windows", osVersion: null, browser: "Chrome", verdict: "ok" });
    expect(diagnose(`${win} Edg/130.0.0.0`)).toMatchObject({ browser: "Edge", verdict: "ok" });
    expect(diagnose("Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0")).toMatchObject({ os: "linux", browser: "Firefox", verdict: "ok" });
    const safari = (version: string) => `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Safari/605.1.15`;
    expect(diagnose(safari("17.1"))).toMatchObject({ os: "mac", browser: "Safari", verdict: "ok" });
    expect(diagnose(safari("15.6"), false, false)).toMatchObject({ verdict: "browser-old" });
    expect(diagnose(win, false, false)).toMatchObject({ verdict: "unsupported" });
  });

  it("agrees with pushSupport on the cases it already knew", () => {
    const ua = iphone("17_4");
    expect(pushSupport({ userAgent: ua, standalone: false, hasPush: false })).toBe("ios-install");
    expect(diagnose(ua).verdict).toBe("ios-install");
  });
});
