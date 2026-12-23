import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import type { HomeCountdown, HomeData, NowView } from "@/lib/main-wam/peserta/home";
import { mainWamPath } from "@/lib/routes";
import { BerandaScreen } from "./BerandaScreen";

/* Beranda H-minus (FigCraft 7672): before the first day the KV hero and Persiapan berangkat take the slide's place; the rest stays. Fake names only. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(() => { cleanup(); });

const NOW = "2026-12-15T08:20:00+07:00";
const live: NowView = { kind: "sesi", sessionId: "s3", title: "Pemaparan departemen", time: "10.00–11.00", place: "Aula Utama", status: "live", statusText: null, when: null, whenAt: null, absen: false, absenCloses: null, progress: 0.5, sessionKind: "sesi" };
const ceklis: HomeCountdown = { days: 21, venue: "Kota Batu", dates: "5 sampai 8 Jan 2027", prep: { kind: "ceklis", href: mainWamPath.session("00000000-0000-4000-8004-000000000090") } };
const data = (patch: Partial<HomeData>): HomeData => ({ migrated: true, now: live, session: null, card: null, refreshAt: null, serverNow: NOW, failed: false, ...patch });
const slots = { misi: <section>Misi contoh</section>, carbon: <section>Jejak karbon contoh</section>, momen: <section>Momen contoh</section> };
const draw = (home: HomeData, lang: "id" | "en" = "id") =>
  render(<LangProvider lang={lang}><BerandaScreen data={home} serverNow={NOW} since="08.18" live={false} slots={slots} /></LangProvider>);
const slide = () => document.querySelector("[aria-roledescription=carousel]");

describe("Beranda before the first day", () => {
  it("shows the hero with the count, the venue and the days, and Persiapan berangkat to the checklist; no slide", () => {
    draw(data({ countdown: ceklis }));
    expect(screen.getByText("Werkudara Annual Meeting")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "21 hari lagi" })).toBeTruthy();
    expect(screen.getByText("Kota Batu · 5 sampai 8 Jan 2027")).toBeTruthy();
    const prep = screen.getByRole("link", { name: /Persiapan berangkat.*Ceklis sebelum berangkat/ });
    expect(prep.getAttribute("href")).toBe(ceklis.prep.href);
    expect(slide()).toBeNull();
    expect(screen.queryByText("Pemaparan departemen")).toBeNull();
    // The rest of Beranda stays.
    for (const kept of ["Misi contoh", "Jejak karbon contoh", "Momen contoh"]) expect(screen.getByText(kept)).toBeTruthy();
  });

  it("leads to Perjalanan with its own line when module Ceklis is off, and says Besok the day before", () => {
    draw(data({ countdown: { ...ceklis, days: 1, prep: { kind: "travel", href: mainWamPath.travel() } } }));
    expect(screen.getByRole("heading", { level: 2, name: "Besok" })).toBeTruthy();
    const prep = screen.getByRole("link", { name: /Persiapan berangkat.*Kumpul, kereta, dan kursimu/ });
    expect(prep.getAttribute("href")).toBe(mainWamPath.travel());
  });

  it("speaks English", () => {
    draw(data({ countdown: { ...ceklis, dates: "5 to 8 Jan 2027" } }), "en");
    expect(screen.getByRole("heading", { level: 2, name: "21 days to go" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Getting ready to go.*Checklist before you leave/ })).toBeTruthy();
  });

  it("the copy has no em dash, ellipsis or exclamation mark", () => {
    draw(data({ countdown: ceklis }));
    expect(document.body.textContent).not.toMatch(/[—…!]/);
  });
});

describe("Beranda during the event", () => {
  it("shows the slide, not the hero or Persiapan berangkat", () => {
    draw(data({ countdown: null }));
    expect(slide()).toBeTruthy();
    expect(screen.getAllByText("Pemaparan departemen").length).toBeGreaterThan(0);
    expect(screen.queryByText("Werkudara Annual Meeting")).toBeNull();
    expect(screen.queryByRole("link", { name: /Persiapan berangkat/ })).toBeNull();
  });
});
