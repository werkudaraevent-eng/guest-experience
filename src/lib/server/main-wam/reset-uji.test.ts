import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.fn(), controlKaraoke = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ rpc }) }));
vi.mock("./karaoke", () => ({ controlKaraoke: (...args: unknown[]) => controlKaraoke(...args) }));
const { resetUji, ujiResetState } = await import("./reset-uji");

const ME = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { rpc.mockReset(); controlKaraoke.mockReset(); vi.spyOn(console, "error").mockImplementation(() => undefined); vi.spyOn(console, "warn").mockImplementation(() => undefined); });

it("only counts when asked what a reset would clear", async () => {
  rpc.mockResolvedValue({ data: { mode: "uji", outsiders: 0, counts: { foto: 12 }, last: null }, error: null });
  expect(await ujiResetState()).toEqual({ migrated: true, outsiders: 0, counts: { foto: 12 }, last: null });
  expect(rpc.mock.calls).toEqual([["mw_uji_reset", { p_run: false }]]);
});

it("waits for its migration", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function public.mw_uji_reset" } });
  expect((await ujiResetState()).migrated).toBe(false);
  await expect(resetUji(ME)).rejects.toMatchObject({ status: 503 });
  expect(controlKaraoke).not.toHaveBeenCalled();
});

it("clears in the database first, then puts Karaoke back", async () => {
  rpc.mockResolvedValue({ data: { outsiders: 0, counts: {}, last: "2026-12-29T16:00:00Z" }, error: null });
  controlKaraoke.mockResolvedValue({});
  expect((await resetUji(ME)).last).toBe("2026-12-29T16:00:00Z");
  expect(rpc.mock.calls[0]).toEqual(["mw_uji_reset", { p_run: true, p_by: ME }]);
  expect(controlKaraoke).toHaveBeenCalledWith({ action: "reset" }, { testing: true });
});

it.each([["MW_UJI_ONLY", undefined, /mode uji/], ["MW_UJI_OUTSIDERS", "3", /3 orang di luar daftar penguji/]])("passes on the database's refusal %s and touches nothing else", async (message, details, says) => {
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message, details } });
  await expect(resetUji(null)).rejects.toMatchObject({ status: 409, message: expect.stringMatching(says) });
  expect(controlKaraoke).not.toHaveBeenCalled();
});

it("says so when only Karaoke is left", async () => {
  rpc.mockResolvedValue({ data: {}, error: null });
  controlKaraoke.mockRejectedValue(new Error("x"));
  await expect(resetUji(ME)).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/Tekan Reset sekali lagi/) });
});
