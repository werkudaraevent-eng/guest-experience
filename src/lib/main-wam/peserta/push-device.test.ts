import { describe, expect, it } from "vitest";
import { pushDiagnosis } from "@/lib/pra-wam/push";
import { causeGroup, deviceParts, incompatibility, installGuess } from "./push-device";

const IPHONE = (os: string, version = "17.4") => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`;
const HOME = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`;
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const diagnose = (userAgent: string, standalone = false, hasPush = true, touchPoints = 0) => pushDiagnosis({ userAgent, standalone, hasPush, touchPoints });

describe("the device line", () => {
  it("names the device, the system with its version, and the browser", () => {
    expect(deviceParts(diagnose(IPHONE("17_4")), "Perangkat")).toEqual(["iPhone", "iOS 17.4", "Safari"]);
    expect(deviceParts(diagnose(HOME("17_4"), true), "Perangkat")).toEqual(["iPhone", "iOS 17.4"]);
    expect(deviceParts(diagnose(ANDROID), "Perangkat")).toEqual(["Android 14", "Chrome"]);
    expect(deviceParts(diagnose(WINDOWS), "Perangkat")).toEqual(["Windows", "Chrome"]);
    expect(deviceParts(diagnose("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.2 Safari/605.1.15", false, true, 5), "Perangkat")).toEqual(["iPad", "iPadOS 17.2", "Safari"]);
    expect(deviceParts(diagnose("SomethingElse/1.0"), "Device")).toEqual(["Device"]);
  });
});

describe("the one message, only when the device cannot", () => {
  it("iOS below 16.4 says its version and the minimum, whether or not it is installed", () => {
    expect(incompatibility(diagnose(IPHONE("15_7", "15.7"), false, false))).toEqual({ key: "peserta.diag.iosOld", vars: { os: "iOS", version: "15.7" } });
    expect(incompatibility(diagnose(HOME("16_3"), true, false))).toEqual({ key: "peserta.diag.iosOld", vars: { os: "iOS", version: "16.3" } });
  });

  it("iOS 16.4 and newer in a Safari tab has no message here: the install steps are what it shows", () => {
    expect(incompatibility(diagnose(IPHONE("16_4", "16.4"), false, false))).toBeNull();
    expect(incompatibility(diagnose(IPHONE("17_4"), false, false))).toBeNull();
  });

  it("a Chrome tab on iOS below 17 is sent to Safari", () => {
    const chrome = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1";
    expect(incompatibility(diagnose(chrome))).toEqual({ key: "peserta.diag.iosBrowser", vars: { browser: "Chrome" } });
  });

  it("an in-app browser is told to open the real one, by name: Safari on iPhone, Chrome elsewhere", () => {
    const instagram = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 Instagram 320.0";
    expect(incompatibility(diagnose(instagram))).toEqual({ key: "peserta.diag.inApp", vars: { browser: "Instagram", target: "Safari" } });
    expect(incompatibility(diagnose(`${ANDROID} [FBAN/FB4A;FBAV/450.0]`, false, false))).toEqual({ key: "peserta.diag.inApp", vars: { browser: "Facebook", target: "Chrome" } });
  });

  it("an old browser is told to update", () => {
    expect(incompatibility(diagnose("Mozilla/5.0 (Linux; Android 6.0) AppleWebKit/537.36 Chrome/70.0 Mobile Safari/537.36", false, false))).toEqual({ key: "peserta.diag.browserOld", vars: { browser: "Chrome" } });
  });

  it("a device that can take notifications gets no message at all, installed or not, on any system", () => {
    for (const device of [diagnose(HOME("17_4"), true), diagnose(ANDROID), diagnose(WINDOWS), diagnose("Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0"), diagnose(HOME("16_4"), true)]) {
      expect(device.verdict).toBe("ok");
      expect(incompatibility(device)).toBeNull();
    }
    expect(incompatibility(null)).toBeNull();
  });
});

describe("causeGroup", () => {
  it("picks the causes that fit the system", () => {
    expect(causeGroup(diagnose(IPHONE("17_4")))).toBe("ios");
    expect(causeGroup(diagnose(ANDROID))).toBe("android");
    expect(causeGroup(diagnose(WINDOWS))).toBe("desktop");
    expect(causeGroup(null)).toBe("desktop");
  });
});

describe("installGuess", () => {
  it("opens the guide for this device and browser", () => {
    expect(installGuess(diagnose(IPHONE("17_4")))).toEqual({ device: "iphone", browser: "safari" });
    expect(installGuess(diagnose("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1"))).toEqual({ device: "iphone", browser: "chrome-ios" });
    expect(installGuess(diagnose(ANDROID))).toEqual({ device: "android", browser: "chrome-android" });
    expect(installGuess(diagnose("Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36"))).toEqual({ device: "android", browser: "samsung" });
    expect(installGuess(diagnose(WINDOWS))).toEqual({ device: "laptop", browser: "chrome-desktop" });
    expect(installGuess(diagnose(`${WINDOWS} Edg/130.0.0.0`))).toEqual({ device: "laptop", browser: "edge" });
  });
});
