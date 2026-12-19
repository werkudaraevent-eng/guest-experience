import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app/saya/undangan";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { AppShell, LayarApp } from "../../../shell";
import { NOTIFIKASI } from "../../../data/saya";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function buka(path: string, hari = "hari-3") {
  jalur = `/dev-preview/wam2026-ui/app/${path}`;
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "peserta", keadaan: hari }));
  await act(async () => {
    render(<AppShell><LayarApp /></AppShell>);
  });
}

describe("Undangan Award Night (1905, 1917)", () => {
  it("amplop tersegel, ketuk segel membuka kartu, konfirmasi hadir", async () => {
    await buka("saya/undangan");
    expect(screen.getByText("Ketuk segel untuk membuka")).toBeTruthy();
    expect(screen.queryByText(/poin/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Ketuk segel untuk membuka/ }));
    expect(screen.getByRole("heading", { name: "Rani Wijaya" })).toBeTruthy();
    expect(screen.getByText(/Kamis, 7 Januari 2027\s+·\s+18\.00 WIB\s+·\s+Aula Utama/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Konfirmasi hadir" }));
    expect((screen.getByRole("button", { name: "Kehadiran terkonfirmasi" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("notifikasi undangan membuka layar Undangan, bukan hasil Award Night", async () => {
    await buka("saya/notifikasi");
    const judul = NOTIFIKASI.find((n) => n.jenis === "undangan")!.judul;
    expect(screen.getByText(judul).closest("a")?.getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/undangan");
  });
});
