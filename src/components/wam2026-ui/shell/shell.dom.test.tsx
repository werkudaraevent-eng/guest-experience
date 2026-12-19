import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/wam2026";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { AdminShell, AppShell, DASAR_ADMIN, DASAR_APP, LayarAdmin, LayarApp, segmenDari } from ".";
import { RUTE, app, jalurKanonis } from "../layar/rute";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("shell aplikasi HP", () => {
  it("Beranda Hari 2: tab bar empat tab, Beranda aktif, kartu Sedang berlangsung", async () => {
    jalur = "/wam2026";
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    const nav = screen.getByRole("navigation", { name: "Navigasi utama" });
    const tab = Array.from(nav.querySelectorAll("a")).map((a) => a.textContent);
    expect(tab).toEqual(["Beranda", "Agenda", "Momen", "Saya"]);
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("Beranda");
    expect(screen.getByText("Pemaparan departemen")).toBeTruthy();
    expect(screen.getByText("Rani")).toBeTruthy();
    expect(screen.getByText("320")).toBeTruthy();
    expect(screen.getByText("Hari 2/4 · Kota Batu")).toBeTruthy();
  });

  it("layar yang belum terdaftar memberi keadaan belum dibuat, shell tetap", async () => {
    jalur = "/wam2026/tidak-ada";
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    expect(screen.getByText("Layar ini belum dibuat")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Navigasi utama" })).toBeTruthy();
  });

  it("tab bar intern: Agenda dan Saya membuka layar intern", async () => {
    jalur = "/wam2026/intern/agenda";
    sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "intern", keadaan: "hari-2" }));
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    const nav = screen.getByRole("navigation", { name: "Navigasi utama" });
    const href = (label: string) => Array.from(nav.querySelectorAll("a")).find((a) => a.textContent === label)?.getAttribute("href");
    expect(href("Agenda")).toBe("/wam2026/intern/agenda");
    expect(href("Saya")).toBe("/wam2026/intern/saya");
    expect(href("Beranda")).toBe("/wam2026");
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("Agenda");
  });

  it("pengalih demo mengganti keadaan hari", async () => {
    jalur = "/wam2026";
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    fireEvent.click(screen.getByRole("button", { expanded: false, name: /Demo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Hari 3" }));
    expect(screen.getByText("Wahana Jatim Park 1")).toBeTruthy();
    expect(JSON.parse(sessionStorage.getItem("wam2026-ui-demo")!)).toEqual({ peran: "peserta", keadaan: "hari-3" });
  });
});

describe("shell admin", () => {
  it("menu samping memuat grup dan item desain", async () => {
    jalur = "/wam2026/admin/kelompok";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    const menu = screen.getByRole("navigation", { name: "Menu admin" });
    expect(menu.textContent).toContain("IKHTISAR");
    expect(menu.textContent).toContain("Peta sekitar hotel");
    expect(menu.querySelector('[aria-current="page"]')?.textContent).toBe("Kelompok");
    expect(screen.getByRole("heading", { level: 1, name: "Kelompok" })).toBeTruthy();
    expect(screen.queryByText("Layar ini belum dibuat")).toBeNull();
  });

  it("subrute menyalakan menu induknya", async () => {
    jalur = "/wam2026/admin/isi-acara/kamar";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    const menu = screen.getByRole("navigation", { name: "Menu admin" });
    expect(menu.querySelector('[aria-current="page"]')?.textContent).toBe("Isi acara");
    const tab = screen.getByRole("navigation", { name: "Bagian" });
    expect(tab.querySelector('[aria-current="page"]')?.textContent).toBe("Kamar");
  });

  it("modul acara tanpa layar tidak punya tab, rute tak terdaftar memberi belum dibuat", async () => {
    jalur = "/wam2026/admin/modul-acara/guess-the-spot/slot/1";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    expect(screen.getByRole("navigation", { name: "Menu admin" }).querySelector('[aria-current="page"]')?.textContent).toBe("Modul acara");
    const tab = screen.getByRole("navigation", { name: "Modul acara" });
    expect(tab.querySelector('[aria-current="page"]')?.textContent).toBe("Guess the Spot");
    expect(tab.textContent).not.toContain("Awarding");
    expect(tab.textContent).not.toContain("Silent Meeting");
    cleanup();
    jalur = "/wam2026/admin/tidak-ada";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    expect(screen.getByText("Layar ini belum dibuat")).toBeTruthy();
  });
});

/* 19 Des 2026: tautan memakai /wam2026, halaman yang sama juga terbuka lewat alamat folder dev-preview. */
describe("alamat /wam2026 dan alamat folder", () => {
  it("segmen layar sama dari /wam2026 dan /dev-preview/wam2026-ui", () => {
    expect(segmenDari("/wam2026/agenda/x", DASAR_APP)).toEqual(["agenda", "x"]);
    expect(segmenDari("/dev-preview/wam2026-ui/app/agenda/x", DASAR_APP)).toEqual(["agenda", "x"]);
    expect(segmenDari("/wam2026", DASAR_APP)).toEqual([]);
    expect(segmenDari("/wam2026/admin/isi-acara/kamar", DASAR_ADMIN)).toEqual(["isi-acara", "kamar"]);
    expect(segmenDari("/dev-preview/wam2026-ui/admin/isi-acara/kamar", DASAR_ADMIN)).toEqual(["isi-acara", "kamar"]);
    expect(segmenDari("/wam2026x/agenda", DASAR_APP)).toEqual([]);
    expect(jalurKanonis("/dev-preview/wam2026-ui")).toBe("/dev-preview/wam2026-ui");
  });

  it("Beranda lewat alamat folder: layar dan tab sama, tautan ke /wam2026", async () => {
    jalur = "/dev-preview/wam2026-ui/app";
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    const nav = screen.getByRole("navigation", { name: "Navigasi utama" });
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("Beranda");
    expect(Array.from(nav.querySelectorAll("a")).find((a) => a.textContent === "Agenda")?.getAttribute("href")).toBe("/wam2026/agenda");
    expect(screen.getByText("Pemaparan departemen")).toBeTruthy();
  });

  it("admin lewat alamat folder menyalakan menu dan tab yang sama", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/isi-acara/kamar";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    const menu = screen.getByRole("navigation", { name: "Menu admin" });
    expect(menu.querySelector('[aria-current="page"]')?.textContent).toBe("Isi acara");
    expect(menu.querySelector('[aria-current="page"]')?.getAttribute("href")).toBe("/wam2026/admin/isi-acara");
    expect(screen.getByRole("navigation", { name: "Bagian" }).querySelector('[aria-current="page"]')?.textContent).toBe("Kamar");
  });

  it("daftar layar di /wam2026/daftar-layar, alur masuk contoh di /wam2026/contoh-masuk", async () => {
    jalur = "/wam2026/tidak-ada";
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    expect(screen.getByRole("link", { name: "Daftar layar" }).getAttribute("href")).toBe("/wam2026/daftar-layar");
    expect(app(RUTE.masuk)).toBe("/wam2026/contoh-masuk");
  });
});
