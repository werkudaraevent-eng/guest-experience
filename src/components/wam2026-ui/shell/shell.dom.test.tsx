import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { AdminShell, AppShell, LayarAdmin, LayarApp } from ".";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("shell aplikasi HP", () => {
  it("Beranda Hari 2: tab bar empat tab, Beranda aktif, kartu Sedang berlangsung", async () => {
    jalur = "/dev-preview/wam2026-ui/app";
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
    jalur = "/dev-preview/wam2026-ui/app/tidak-ada";
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    expect(screen.getByText("Layar ini belum dibuat")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Navigasi utama" })).toBeTruthy();
  });

  it("tab bar intern: Agenda dan Saya membuka layar intern", async () => {
    jalur = "/dev-preview/wam2026-ui/app/intern/agenda";
    sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "intern", keadaan: "hari-2" }));
    await act(async () => {
      render(<AppShell><LayarApp /></AppShell>);
    });
    const nav = screen.getByRole("navigation", { name: "Navigasi utama" });
    const href = (label: string) => Array.from(nav.querySelectorAll("a")).find((a) => a.textContent === label)?.getAttribute("href");
    expect(href("Agenda")).toBe("/dev-preview/wam2026-ui/app/intern/agenda");
    expect(href("Saya")).toBe("/dev-preview/wam2026-ui/app/intern/saya");
    expect(href("Beranda")).toBe("/dev-preview/wam2026-ui/app");
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("Agenda");
  });

  it("pengalih demo mengganti keadaan hari", async () => {
    jalur = "/dev-preview/wam2026-ui/app";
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
    jalur = "/dev-preview/wam2026-ui/admin/kelompok";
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
    jalur = "/dev-preview/wam2026-ui/admin/isi-acara/kamar";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    const menu = screen.getByRole("navigation", { name: "Menu admin" });
    expect(menu.querySelector('[aria-current="page"]')?.textContent).toBe("Isi acara");
    const tab = screen.getByRole("navigation", { name: "Bagian" });
    expect(tab.querySelector('[aria-current="page"]')?.textContent).toBe("Kamar");
  });

  it("modul acara tanpa layar tidak punya tab, rute tak terdaftar memberi belum dibuat", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/guess-the-spot/slot/1";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    expect(screen.getByRole("navigation", { name: "Menu admin" }).querySelector('[aria-current="page"]')?.textContent).toBe("Modul acara");
    const tab = screen.getByRole("navigation", { name: "Modul acara" });
    expect(tab.querySelector('[aria-current="page"]')?.textContent).toBe("Guess the Spot");
    expect(tab.textContent).not.toContain("Awarding");
    expect(tab.textContent).not.toContain("Silent Meeting");
    cleanup();
    jalur = "/dev-preview/wam2026-ui/admin/tidak-ada";
    await act(async () => {
      render(<AdminShell><LayarAdmin /></AdminShell>);
    });
    expect(screen.getByText("Layar ini belum dibuat")).toBeTruthy();
  });
});
