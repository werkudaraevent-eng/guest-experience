import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdminApiError } from "@/components/admin/shared/api";
import type { UjiResetState } from "@/lib/main-wam/reset-uji";
import { mainWamAdminApi } from "@/lib/routes";

const request = vi.fn();
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
const { ResetUjiCard } = await import("./ResetUjiCard");
afterEach(() => { cleanup(); request.mockReset(); });

const state = (more: Partial<UjiResetState> = {}): UjiResetState => ({ migrated: true, outsiders: 0, counts: { gts: 26, foto: 12, komentar: 6 }, last: null, ...more });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

it("lists what goes and what stays, counts again, asks, then clears", async () => {
  request.mockResolvedValueOnce({ message: "", data: state({ counts: { gts: 30 } }) }).mockResolvedValueOnce({ message: "Hasil uji sudah bersih.", data: state({ counts: {}, last: "2026-12-29T16:30:00Z" }) });
  render(<ResetUjiCard id="r" mode="uji" initial={state()} />);
  expect(screen.getByRole("list", { name: "Yang dibersihkan" }).textContent).toContain("12 foto, 6 komentar");
  expect(screen.getByRole("list", { name: "Yang tidak disentuh" }).textContent).toContain("Vote menu makan");
  fireEvent.click(button("Reset hasil uji"));
  expect((await screen.findByRole("alert")).textContent).toMatch(/Lanjutkan\?/);
  expect(screen.getByText("30 jawaban")).toBeTruthy();
  expect(request.mock.calls).toEqual([[mainWamAdminApi.testReset]]);
  fireEvent.click(button("Ya, bersihkan sekarang"));
  expect(await screen.findByText("Hasil uji sudah bersih.")).toBeTruthy();
  expect(request.mock.calls[1]).toEqual([mainWamAdminApi.testReset, { method: "POST" }]);
  expect(screen.getByText("Reset terakhir: 29 Des, 23.30 WIB.")).toBeTruthy();
});

it("Batal clears nothing", async () => {
  request.mockResolvedValueOnce({ message: "", data: state() });
  render(<ResetUjiCard id="r" mode="uji" initial={state()} />);
  fireEvent.click(button("Reset hasil uji"));
  await screen.findByRole("alert");
  fireEvent.click(button("Batal"));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

it.each(["pra", "semua"] as const)("cannot be pressed in mode %s", mode => {
  render(<ResetUjiCard id="r" mode={mode} initial={state()} />);
  expect(button("Reset hasil uji").disabled).toBe(true);
  expect(screen.getByText(/Hanya bisa dipakai saat Mode acara/)).toBeTruthy();
});

it("is held while somebody outside the penguji has results", async () => {
  request.mockResolvedValueOnce({ message: "", data: state({ outsiders: 2 }) });
  render(<ResetUjiCard id="r" mode="uji" initial={state({ outsiders: 2 })} />);
  expect(screen.getByText(/2 orang di luar daftar penguji/)).toBeTruthy();
  fireEvent.click(button("Reset hasil uji"));
  expect(((await screen.findByRole("button", { name: "Ya, bersihkan sekarang" })) as HTMLButtonElement).disabled).toBe(true);
});

it("waits for its migration, and shows a refusal", async () => {
  const { unmount } = render(<ResetUjiCard id="r" mode="uji" initial={state({ migrated: false })} />);
  expect(screen.getByText(/menunggu pembaruan sistem/)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  unmount();
  request.mockRejectedValueOnce(new AdminApiError("Ditolak."));
  render(<ResetUjiCard id="r" mode="uji" initial={state()} />);
  fireEvent.click(button("Reset hasil uji"));
  expect((await screen.findByRole("alert")).textContent).toBe("Ditolak.");
});
