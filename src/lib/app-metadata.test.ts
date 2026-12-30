import { describe, expect, it, vi } from "vitest";
import { byJourney, JOURNEY_BRAND_SUFFIX } from "./app-metadata";
import type { EventRecord } from "./types";

vi.mock("server-only", () => ({}));
vi.mock("@/components/wellbeing/font", () => ({ sans: { variable: "--wlm-sans" }, numbers: { variable: "--wlm-num" }, fontVars: "--wlm-sans --wlm-num" }));
vi.mock("@/components/hr/font", () => ({ jakarta: { variable: "--font-hr" } }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "--font-mw" }));
vi.mock("@/components/main-wam/i18n", () => ({ LangProvider: ({ children }: { children: unknown }) => children }));
vi.mock("@/components/main-wam/theme", () => ({ MainWamTheme: ({ children }: { children: unknown }) => children, mainWamThemeColor: () => undefined, PAGE_COLORS: { dark: "#000", light: "#fff" } }));
vi.mock("@/components/main-wam/kuis/BigScreen", () => ({ BigScreen: () => null }));
vi.mock("@/components/tv/TvBoard", () => ({ TvBoard: () => null }));
vi.mock("@/components/tv/font", () => ({ marcellus: { variable: "--tv-marcellus" } }));
vi.mock("@/components/pra-wam/PwaRegister", () => ({ PwaRegister: () => null }));
vi.mock("@/components/pra-wam/WamNavigator", () => ({ WamNavigator: () => null }));
vi.mock("@/components/guest/EventExperience", () => ({ EventExperience: () => null }));
vi.mock("@/components/guest/GuidePage", () => ({ GuidePage: () => null }));
vi.mock("@/components/guest/PhotoGallery", () => ({ PhotoGallery: () => null }));
vi.mock("@/components/guest/PlaceGuide", () => ({ PlaceGuide: () => null }));
vi.mock("@/components/guest/PosterView", () => ({ PosterView: () => null }));
vi.mock("@/components/guest/PosterPage", () => ({ PosterPage: () => null }));
vi.mock("@/components/guest/TicketView", () => ({ TicketView: () => null }));
vi.mock("@/components/guest/csr/CsrExperience", () => ({ CsrExperience: () => null }));

describe("byJourney", () => {
  it("appends the shared brand suffix to app names", () => {
    expect(JOURNEY_BRAND_SUFFIX).toBe(" - by Journey");
    expect(byJourney("WG Coffee")).toBe("WG Coffee - by Journey");
    expect(byJourney("WLM")).toBe("WLM - by Journey");
    expect(byJourney("WG People")).toBe("WG People - by Journey");
    expect(byJourney("Booking Ruangan")).toBe("Booking Ruangan - by Journey");
  });

  it("trims whitespace and avoids duplicating the suffix", () => {
    expect(byJourney("  WAM 2026  ")).toBe("WAM 2026 - by Journey");
    expect(byJourney("Kuis Live WAM - by Journey")).toBe("Kuis Live WAM - by Journey");
    expect(byJourney("   ")).toBe("Journey");
  });
});

describe("per-app metadata across monolith apps", () => {
  it("configures distinct siteName (- by Journey), tab titles without duplication, and OG images on standalone apps", async () => {
    const [
      { metadata: coffee },
      { wlmMetadata },
      { metadata: people },
      { metadata: booking },
      { metadata: wam },
      { metadata: wamAcara },
      { metadata: tvHome },
      { metadata: tvScreen },
      { metadata: kuisScreen },
      { metadata: admin },
    ] = await Promise.all([
      import("@/app/coffee/layout"),
      import("@/lib/wellbeing/brand"),
      import("@/app/people/layout"),
      import("@/app/booking/layout"),
      import("@/app/wam/layout"),
      import("@/app/wam/acara/layout"),
      import("@/app/tv/page"),
      import("@/app/tv/[key]/page"),
      import("@/app/kuis/[key]/page"),
      import("@/app/admin/layout"),
    ]);

    const wlm = wlmMetadata();
    expect(coffee.openGraph).toMatchObject({ siteName: "WG Coffee - by Journey" });
    expect(wlm.openGraph).toMatchObject({ siteName: "WLM - by Journey" });

    expect(people.title).toEqual({ default: "WG People", template: "%s · WG People" });
    expect(people.openGraph).toMatchObject({
      siteName: "WG People - by Journey",
      images: [expect.objectContaining({ url: "/people/opengraph-image", width: 1080, height: 1080 })],
    });
    expect(people.twitter).toMatchObject({ card: "summary" });

    expect(booking.title).toEqual({ default: "Booking Ruangan", template: "%s · Booking Ruangan" });
    expect(booking.manifest).toBe("/booking/manifest.webmanifest");
    expect(booking.openGraph).toMatchObject({
      siteName: "Booking Ruangan - by Journey",
      images: [expect.objectContaining({ url: "/booking/opengraph-image", width: 1080, height: 1080 })],
    });
    expect(booking.twitter).toMatchObject({ card: "summary" });

    // WAM child pages already include "· WAM", so its template avoids double "· WAM · WAM".
    expect(wam.title).toEqual({ default: "WAM", template: "%s" });
    expect(wam.openGraph).toMatchObject({
      siteName: "WAM - by Journey",
      images: [expect.objectContaining({ url: "/wam/opengraph-image", width: 1080, height: 1080 })],
    });

    expect(wamAcara.title).toEqual({ default: "WAM 2026", template: "%s · WAM 2026" });
    expect(wamAcara.openGraph).toMatchObject({
      siteName: "WAM 2026 - by Journey",
      images: [expect.objectContaining({ url: "/wam2026/opengraph-image", width: 1080, height: 1080 })],
    });

    expect(tvHome.title).toEqual({ absolute: "TV Announcement" });
    expect(tvHome.openGraph).toMatchObject({
      siteName: "TV Announcement - by Journey",
      images: [expect.objectContaining({ url: "/tv/opengraph-image", width: 1080, height: 1080 })],
    });
    expect(tvScreen.title).toEqual({ absolute: "TV Announcement" });
    expect(tvScreen.openGraph).toMatchObject({ siteName: "TV Announcement - by Journey" });

    expect(kuisScreen.title).toEqual({ absolute: "Kuis Live WAM" });
    expect(kuisScreen.openGraph).toMatchObject({
      siteName: "Kuis Live WAM - by Journey",
      images: [expect.objectContaining({ url: "/kuis/opengraph-image", width: 1080, height: 1080 })],
    });

    expect(admin.title).toEqual({ default: "Admin acara", template: "%s · Admin" });
    expect(admin.openGraph).toMatchObject({ siteName: "Admin - by Journey" });
  }, 15_000);

  it("maps sub-brand guest event kinds to standalone app metadata and keeps Journey events under Journey", async () => {
    const { eventMetadata } = await import("@/app/_guest/pages");
    const sampleEvent = (kind: string, title = "Judul Acara"): EventRecord => ({
      id: "ev-1",
      slug: "contoh",
      title,
      event_kind: kind,
      timezone: "Asia/Jakarta",
      theme: { key: "werkudara" },
    } as unknown as EventRecord);

    expect(eventMetadata(null, false, "csr")).toMatchObject({
      title: { absolute: "Friday Sharing" },
      applicationName: "Friday Sharing",
      openGraph: { siteName: "Friday Sharing - by Journey" },
    });
    expect(eventMetadata(sampleEvent("panduan", "Kantor Jogja"))).toMatchObject({
      title: { absolute: "Kantor Jogja · Panduan Lokasi" },
      applicationName: "Panduan Lokasi",
      openGraph: { siteName: "Panduan Lokasi - by Journey" },
    });
    expect(eventMetadata(null, true, "kunjungan")).toMatchObject({
      title: { absolute: "Undangan personal" },
      applicationName: "Welcome",
      openGraph: { siteName: "Welcome - by Journey" },
    });
    expect(eventMetadata(sampleEvent("kartu", "Selamat Idul Fitri"))).toMatchObject({
      title: { absolute: "Selamat Idul Fitri · Kartu Ucapan" },
      applicationName: "Kartu Ucapan",
      openGraph: { siteName: "Kartu Ucapan - by Journey" },
    });
    expect(eventMetadata(sampleEvent("eguide", "Panduan Perjalanan"))).toMatchObject({
      title: { absolute: "Panduan Perjalanan · E-Guide" },
      applicationName: "E-Guide",
      openGraph: { siteName: "E-Guide - by Journey" },
    });
    expect(eventMetadata(sampleEvent("event", "Workshop Tahunan"))).toMatchObject({
      title: "Workshop Tahunan",
      openGraph: { siteName: "Werkudara Journey" },
    });
  }, 15_000);
});
