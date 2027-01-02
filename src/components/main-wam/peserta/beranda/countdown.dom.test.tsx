import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import type { HomeCountdown, HomeData, NowView } from "@/lib/main-wam/peserta/home";
import { mainWamPath } from "@/lib/routes";
import { BerandaScreen } from "./BerandaScreen";

/* Beranda H-minus (FigCraft 7672): before the first day one KV card with the count and Persiapan berangkat inside it takes the slide's place (owner 24 Dec 2026); the rest stays. Fake names only. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(() => { cleanup(); });

const NOW = "2026-12-15T08:20:00+07:00";
const live: NowView = { kind: "sesi", sessionId: "s3", title: "Pemaparan departemen", time: "10.00–11.00", place: "Aula Utama", status: "live", statusText: null, when: null, whenAt: null, absen: false, absenCloses: null, progress: 0.5, sessionKind: "sesi" };
const ceklis: HomeCountdown = { days: 21, venue: "Kota Batu", dates: "5 sampai 8 Jan 2027", prep: { kind: "ceklis", href: mainWamPath.session("00000000-0000-4000-8004-000000000090"), title: "Persiapan berangkat", place: "Di rumah · selesaikan sebelum 3 Januari", done: 2, total: 5 } };
const data = (patch: Partial<HomeData>): HomeData => ({ migrated: true, now: live, session: null, card: null, refreshAt: null, serverNow: NOW, failed: false, ...patch });
const slots = { misi: <section>Misi contoh</section>, carbon: <section>Jejak karbon contoh</section>, momen: <section>Momen contoh</section>, dresscode: <section>Dresscode contoh</section> };
const draw = (home: HomeData, lang: "id" | "en" = "id") =>
  render(<LangProvider lang={lang}><BerandaScreen data={home} serverNow={NOW} since="08.18" live={false} slots={slots} /></LangProvider>);
const slide = () => document.querySelector("[aria-roledescription=carousel]");

describe("Beranda before the first day", () => {
  it("shows one card with the count, the venue and the days, and Persiapan berangkat with one button to the checklist; no slide", () => {
    draw(data({ countdown: ceklis }));
    const cards = document.querySelectorAll("article");
    const card = screen.getByRole("heading", { level: 2, name: "21 hari lagi" }).closest("article")!;
    expect(cards[0]).toBe(card);
    expect(card.textContent).toContain("Werkudara Annual Meeting");
    expect(card.textContent).toContain("Kota Batu · 5 sampai 8 Jan 2027");
    // Persiapan berangkat is inside the same card, as Agenda shows it: title, place line, ticks, one button.
    expect(card.querySelector("h3")?.textContent).toBe("Persiapan berangkat");
    expect(card.textContent).toContain("Di rumah · selesaikan sebelum 3 Januari");
    expect(card.textContent).toContain("Ceklis · 2 dari 5");
    const links = card.querySelectorAll("a");
    expect(links.length).toBe(1);
    const open = screen.getByRole("link", { name: "Lihat persiapan" });
    expect(card.contains(open)).toBe(true);
    expect(open.getAttribute("href")).toBe(ceklis.prep.href);
    expect(open.getAttribute("aria-describedby")).toBe(card.querySelector("h3")?.id);
    // Dresscode dan bawaan comes right after, outside the card.
    expect(card.nextElementSibling?.textContent).toBe("Dresscode contoh");
    expect(slide()).toBeNull();
    expect(screen.queryByText("Pemaparan departemen")).toBeNull();
    // The rest of Beranda stays.
    for (const kept of ["Misi contoh", "Jejak karbon contoh", "Momen contoh"]) expect(screen.getByText(kept)).toBeTruthy();
  });

  it("leads to Perjalanan with its own line when module Ceklis is off, and says Besok the day before", () => {
    draw(data({ countdown: { ...ceklis, days: 1, prep: { kind: "travel", href: mainWamPath.travel() } } }));
    expect(screen.getByRole("heading", { level: 2, name: "Besok" })).toBeTruthy();
    expect(screen.getByText("Kumpul, kereta, dan kursimu")).toBeTruthy();
    expect(screen.queryByText(/Ceklis ·/)).toBeNull();
    expect(screen.getByRole("link", { name: "Lihat persiapan" }).getAttribute("href")).toBe(mainWamPath.travel());
  });

  it("says Semua siap when every item is ticked, and falls back to its own line when the agenda has no place", () => {
    draw(data({ countdown: { ...ceklis, prep: { ...ceklis.prep, place: null, done: 5, total: 5 } as HomeCountdown["prep"] } }));
    expect(screen.getByText("Semua siap")).toBeTruthy();
    expect(screen.getByText("Ceklis sebelum berangkat")).toBeTruthy();
  });

  it("speaks English", () => {
    draw(data({ countdown: { ...ceklis, dates: "5 to 8 Jan 2027" } }), "en");
    expect(screen.getByRole("heading", { level: 2, name: "21 days to go" })).toBeTruthy();
    expect(screen.getByText("Checklist · 2 of 5", { exact: false })).toBeTruthy();
    expect(screen.getByRole("link", { name: "See preparation" })).toBeTruthy();
  });

  it("the copy has no em dash, ellipsis or exclamation mark", () => {
    draw(data({ countdown: ceklis }));
    expect(document.body.textContent).not.toMatch(/[—…!]/);
  });
});

describe("Beranda during the event", () => {
  it("closes with Jejak karbon, after Momen and Sekitar hotel (owner, 2 Jan 2027)", () => {
    render(<LangProvider lang="id"><BerandaScreen data={data({})} serverNow={NOW} since="08.18" live={false} slots={{ ...slots, peta: <section>Peta contoh</section> }} /></LangProvider>);
    expect(screen.getAllByText(/^(Momen|Peta|Jejak karbon) contoh$/).map(item => item.textContent)).toEqual(["Momen contoh", "Peta contoh", "Jejak karbon contoh"]);
  });

  it("shows the slide, not the countdown card or Persiapan berangkat", () => {
    draw(data({ countdown: null }));
    expect(slide()).toBeTruthy();
    expect(screen.getAllByText("Pemaparan departemen").length).toBeGreaterThan(0);
    expect(screen.queryByText("Werkudara Annual Meeting")).toBeNull();
    expect(screen.queryByRole("link", { name: "Lihat persiapan" })).toBeNull();
  });
});
