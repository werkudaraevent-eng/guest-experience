import { describe, expect, it } from "vitest";
import { badgeCall, resolveOpen } from "./native-bridge";

const ORIGIN = "https://journey.example";
const HERE = { pathname: "/wam2026/notifikasi", search: "" };

describe("resolveOpen: where an open window goes for a tapped notification", () => {
  it("a screen of this site, as a path", () => {
    expect(resolveOpen(`${ORIGIN}/wam2026/agenda/abc`, ORIGIN, HERE)).toEqual({ href: "/wam2026/agenda/abc", sameScreen: false });
    expect(resolveOpen("/wam2026/agenda/abc?x=1", ORIGIN, HERE)).toEqual({ href: "/wam2026/agenda/abc?x=1", sameScreen: false });
  });

  it("only the # differs: the same screen (an announcement's own sheet)", () => {
    expect(resolveOpen(`${ORIGIN}/wam2026/notifikasi#kabar-1`, ORIGIN, HERE)).toEqual({ href: "/wam2026/notifikasi#kabar-1", sameScreen: true });
  });

  it("while WAM 2026 is at /wam, a push that still says /wam2026 opens at /wam", () => {
    const here = { pathname: "/wam/notifikasi", search: "" };
    expect(resolveOpen(`${ORIGIN}/wam2026/notifikasi#kabar-1`, ORIGIN, here)).toEqual({ href: "/wam/notifikasi#kabar-1", sameScreen: true });
    expect(resolveOpen(`${ORIGIN}/wam2026/agenda/abc`, ORIGIN, here)).toEqual({ href: "/wam/agenda/abc", sameScreen: false });
    expect(resolveOpen(`${ORIGIN}/wam/agenda/abc`, ORIGIN, here)).toEqual({ href: "/wam/agenda/abc", sameScreen: false });
  });

  it("never leaves the site, and never throws on nonsense", () => {
    expect(resolveOpen("https://evil.example/wam2026", ORIGIN, HERE)).toBeNull();
    expect(resolveOpen("http://[", ORIGIN, HERE)).toBeNull();
  });
});

describe("badgeCall", () => {
  it("a count on the icon, none for zero, and never wider than two digits", () => {
    expect(badgeCall(3)).toEqual({ set: 3 });
    expect(badgeCall(0)).toEqual({ clear: true });
    expect(badgeCall(-2)).toEqual({ clear: true });
    expect(badgeCall(250)).toEqual({ set: 99 });
  });
});
