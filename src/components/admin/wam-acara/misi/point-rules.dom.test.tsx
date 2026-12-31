import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";
import { DEFAULT_MISSION_SETTINGS } from "@/lib/main-wam/misi/types";
import type { AdminMisi } from "@/lib/server/main-wam/misi/admin";

const request = vi.fn();
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
const { PointRulesCard, POINT_RULES_API } = await import("./PointRulesCard");
const { MissionsAdmin } = await import("./MissionsAdmin");
const { AdminApiError } = await import("@/components/admin/shared/api");

afterEach(() => { cleanup(); request.mockReset(); });

const ready = { rules: { ...DEFAULT_POINT_RULES }, migrated: true, interaction: true, instan: true, fair: true };
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const posted = () => request.mock.calls.filter(([url, init]) => url === POINT_RULES_API && init?.method === "POST");

it("shows the numbers with their defaults as hints", () => {
  render(<PointRulesCard initial={ready} />);
  expect(field("Poin tiap posting Momen").value).toBe("20");
  expect(field("Jeda antar posting yang dapat poin (menit)").value).toBe("60");
  expect(field("Bonus gratitude minimum").value).toBe("10");
  expect(field("Bonus gratitude maksimum").value).toBe("50");
  expect(field("Poin Jejak karbon").value).toBe("30");
  expect(field("Poin tiap reaksi").value).toBe("2");
  expect(field("Poin tiap foto yang dikomentari").value).toBe("5");
  expect(field("Batas poin reaksi dan komentar per hari").value).toBe("30");
  expect(field("Poin tiap Instan").value).toBe("5");
  expect(field("Batas poin Instan per hari").value).toBe("30");
  const hintOf = (label: string) => document.getElementById(field(label).getAttribute("aria-describedby")!)!.textContent;
  expect(hintOf("Poin tiap posting Momen")).toBe("Bawaan 20.");
  expect(hintOf("Jeda antar posting yang dapat poin (menit)")).toMatch(/^Bawaan 60\..*bonus gratitude/);
  expect(hintOf("Bonus gratitude minimum")).toBe("Bawaan 10.");
  expect(hintOf("Bonus gratitude maksimum")).toBe("Bawaan 50.");
  expect(hintOf("Poin Jejak karbon")).toMatch(/^Bawaan 30\./);
});

it("saves the rules as numbers and shows a toast", async () => {
  request.mockResolvedValue({ ok: true, message: "Aturan poin tersimpan.", data: { rules: { ...DEFAULT_POINT_RULES, momenPoints: 25, karbonPoints: 40 }, migrated: true, interaction: true, instan: true, fair: true } });
  render(<PointRulesCard initial={ready} />);
  fireEvent.change(field("Poin tiap posting Momen"), { target: { value: "25" } });
  fireEvent.change(field("Poin Jejak karbon"), { target: { value: "40" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan aturan poin" }));
  await waitFor(() => expect(posted()).toHaveLength(1));
  expect(JSON.parse(posted()[0][1].body)).toEqual({ ...DEFAULT_POINT_RULES, momenPoints: 25, karbonPoints: 40 });
  expect(await screen.findByText("Aturan poin tersimpan.")).toBeTruthy();
});

it("shows the problem next to the field and sends nothing", () => {
  render(<PointRulesCard initial={ready} />);
  fireEvent.change(field("Bonus gratitude minimum"), { target: { value: "60" } });
  fireEvent.change(field("Jeda antar posting yang dapat poin (menit)"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan aturan poin" }));
  expect(posted()).toHaveLength(0);
  expect(screen.getByText("Minimum tidak boleh lebih besar dari maksimum.")).toBeTruthy();
  expect(screen.getByText("Isi angka bulat, 0 atau lebih.")).toBeTruthy();
  expect(field("Bonus gratitude minimum").getAttribute("aria-invalid")).toBe("true");
  expect(field("Bonus gratitude maksimum").getAttribute("aria-invalid")).toBeNull();
});

it("keeps a server error on the page", async () => {
  request.mockRejectedValue(new AdminApiError("Aturan poin gagal disimpan.", undefined, 500));
  render(<PointRulesCard initial={ready} />);
  fireEvent.click(screen.getByRole("button", { name: "Simpan aturan poin" }));
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Aturan poin gagal disimpan.");
});

it("says it waits for the migration and keeps the save button off", () => {
  render(<PointRulesCard initial={{ ...ready, migrated: false }} />);
  expect(screen.getByText(/Menunggu migrasi 202612230002/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Simpan aturan poin" }) as HTMLButtonElement).disabled).toBe(true);
});

it("keeps the older numbers in reach while reactions and comments wait for their migration", () => {
  render(<PointRulesCard initial={{ ...ready, interaction: false, instan: false }} />);
  expect(screen.getByText(/menunggu migrasi 202612270020/)).toBeTruthy();
  expect(screen.queryByLabelText("Poin tiap reaksi")).toBeNull();
  expect((screen.getByRole("button", { name: "Simpan aturan poin" }) as HTMLButtonElement).disabled).toBe(false);
});

it("does not ask the Instan numbers before their migration", () => {
  render(<PointRulesCard initial={{ ...ready, instan: false }} />);
  expect(screen.getByText(/Poin Instan menunggu migrasi 202612280030/)).toBeTruthy();
  expect(screen.queryByLabelText("Poin tiap Instan")).toBeNull();
  expect(screen.getByLabelText("Poin tiap reaksi")).toBeTruthy();
});

it("puts the defaults back without saving", () => {
  render(<PointRulesCard initial={{ rules: { ...DEFAULT_POINT_RULES, momenPoints: 99 }, migrated: true, interaction: true, instan: true, fair: true }} />);
  expect(field("Poin tiap posting Momen").value).toBe("99");
  fireEvent.click(screen.getByRole("button", { name: "Pakai angka bawaan" }));
  expect(field("Poin tiap posting Momen").value).toBe("20");
  expect(request).not.toHaveBeenCalled();
});

it("asks the API when the page gave no rules", async () => {
  request.mockResolvedValue({ ok: true, message: "", data: { rules: { ...DEFAULT_POINT_RULES, gratitudeMax: 45 }, migrated: true, interaction: true, instan: true, fair: true } });
  render(<PointRulesCard />);
  expect(await screen.findByLabelText("Bonus gratitude maksimum")).toHaveProperty("value", "45");
  expect(request).toHaveBeenCalledWith(POINT_RULES_API);
});

it("sits in Misi, Pengaturan", () => {
  const data: AdminMisi = { migrated: true, settings: DEFAULT_MISSION_SETTINGS, missions: [], completions: [], reviewQueue: [], leaderboard: [], manual: [], sessions: [], people: [] };
  render(<MissionsAdmin initial={data} initialTab="pengaturan" pointRules={ready} />);
  expect(screen.getByRole("heading", { name: "Aturan poin" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Pengaturan misi" })).toBeTruthy();
});

it("asks the numbers of migration 202612310030 only once it is in, and says what waits", () => {
  const { unmount } = render(<PointRulesCard initial={{ ...ready, fair: false }} />);
  expect(screen.queryByLabelText("Poin posting dengan wajah orang")).toBeNull();
  expect(document.body.textContent).toContain("menunggu migrasi 202612310030");
  unmount();
  render(<PointRulesCard initial={ready} />);
  expect(["Poin posting dengan wajah orang", "Poin posting yang diragukan AI", "Dihitung setengah sampai"].map(label => (screen.getByLabelText(label) as HTMLInputElement).value)).toEqual(["30", "5", "90"]);
});
