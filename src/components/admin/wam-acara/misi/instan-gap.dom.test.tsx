import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DEFAULT_MISSION_SETTINGS } from "@/lib/main-wam/misi/types";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";
import type { AdminMisi } from "@/lib/server/main-wam/misi/admin";

const request = vi.fn();
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
const { INSTAN_GAP_API } = await import("./InstanGapCard");
const { MissionsAdmin } = await import("./MissionsAdmin");

afterEach(() => { cleanup(); request.mockReset(); });

const data: AdminMisi = { migrated: true, settings: DEFAULT_MISSION_SETTINGS, missions: [], completions: [], reviewQueue: [], leaderboard: [], manual: [], sessions: [], people: [] };
const open = (instanGap?: number) => render(<MissionsAdmin initial={data} initialTab="pengaturan" instanGap={instanGap} pointRules={{ rules: DEFAULT_POINT_RULES, migrated: true, interaction: true, instan: true, fair: true }} />);
const field = () => screen.getByLabelText<HTMLInputElement>("Jeda antar unggahan Instan (menit)");
const save = () => fireEvent.click(screen.getByRole("button", { name: "Simpan jeda" }));

it("Misi, Pengaturan: shows the pause (none by default) and saves another", async () => {
  request.mockResolvedValue({ ok: true, message: "Jeda Instan tersimpan.", data: { minutes: 10 } });
  open();
  expect(field().value).toBe("0");
  fireEvent.change(field(), { target: { value: "10" } });
  save();
  await waitFor(() => expect(request).toHaveBeenCalledWith(INSTAN_GAP_API, { method: "POST", body: JSON.stringify({ minutes: 10 }) }));
  expect(await screen.findByText("Jeda Instan tersimpan.")).toBeTruthy();
});

it("says what is wrong next to the field and sends nothing", () => {
  open(5);
  expect(field().value).toBe("5");
  for (const [value, message] of [["", "Isi angka bulat, 0 atau lebih."], ["241", "Paling banyak 240."]]) {
    fireEvent.change(field(), { target: { value } });
    save();
    expect(screen.getByText(message)).toBeTruthy();
  }
  expect(request).not.toHaveBeenCalled();
});
