import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { NavigatorPhotoHint } from "@/components/main-wam/poin/PointHint";
import { setActiveLang } from "@/lib/main-wam/i18n";
import { mainWamPath } from "@/lib/routes";
import { SayaScreen } from "../saya/SayaScreen";
import { NavigatorShortcuts } from "./NavigatorShortcuts";

/* Navigator WAM (23 Des 2026): Beranda's shortcuts, Saya without the game, and the Momen editor's "tanpa poin" line. Fake names only. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

afterEach(() => { cleanup(); setActiveLang("id"); });
const text = () => document.body.textContent ?? "";

describe("Beranda: Navigator WAM's shortcuts", () => {
  it("names the role, opens Cemilan peserta and Bantu isi jejak karbon, and says photos earn no points", () => {
    render(<NavigatorShortcuts />);
    expect(screen.getByRole("heading", { name: "Navigator WAM" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Cemilan peserta.*Rekap dan favorit tiap peserta/ }).getAttribute("href")).toBe(mainWamPath.navigatorSnacks);
    expect(screen.getByRole("link", { name: /Bantu isi jejak karbon.*Untuk peserta yang belum mengisi/ }).getAttribute("href")).toBe(mainWamPath.navigatorCarbon);
    expect(text()).toContain("Foto yang kamu posting tampil di Momen untuk semua orang, tanpa poin.");
    expect(text()).not.toMatch(/Kru|Intern|Misi|Klasemen/);
  });

  it("speaks English too", () => {
    render(<LangProvider lang="en"><NavigatorShortcuts /></LangProvider>);
    expect(screen.getByRole("heading", { name: "WAM Navigator" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Participants' snacks/ })).toBeTruthy();
    expect(text()).toContain("Photos you post show in Momen for everyone, without points.");
  });
});

describe("Saya: Navigator WAM", () => {
  const props = { name: "Rani", fullName: "Rani Contoh", line: "Navigator WAM - CoE", photo: null, room: { title: "Kamar 208", sub: "3 orang · bersama Sari, Dewi" }, carbon: true, mosaic: true };

  it("shows the role on the profile card and hides Kelompokku, Klasemen, Mozaik, Misi and Riwayat poin; the room and Jejak karbon stay (Keluar is in Pengaturan)", () => {
    render(<SayaScreen {...props} points={340} navigator />);
    expect(screen.getByText("Navigator WAM - CoE")).toBeTruthy();
    for (const gone of [/Kelompokku/, /Klasemen WAM/, /Mozaik/, /Misi dan poin/, /Riwayat poin/]) expect(screen.queryByRole("link", { name: gone }), String(gone)).toBeNull();
    expect(screen.getByRole("link", { name: /Kamar 208/ }).getAttribute("href")).toBe(mainWamPath.room);
    expect(screen.getByRole("link", { name: /Jejak karbon/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Keluar" })).toBeNull();
  });

  it("a participant still sees all of them", () => {
    render(<SayaScreen {...props} line="CoE" points={340} />);
    for (const shown of [/Kelompokku/, /Klasemen WAM/, /Mozaik/, /Misi dan poin/, /Riwayat poin/]) expect(screen.getByRole("link", { name: shown }), String(shown)).toBeTruthy();
  });
});

describe("Momen editor: the Navigator's photo note", () => {
  it("says their photo earns no points but still shows in Timeline and Galeri (id and en)", () => {
    const { unmount } = render(<NavigatorPhotoHint />);
    expect(text()).toBe("Foto Navigator tidak dapat poin. Fotomu tetap tampil di Timeline dan Galeri.");
    expect(document.querySelector("[data-point-hint=navigator]")).toBeTruthy();
    unmount();
    render(<LangProvider lang="en"><NavigatorPhotoHint /></LangProvider>);
    expect(text()).toBe("Navigator photos earn no points. Your photo still shows in the Timeline and Gallery.");
  });
});
