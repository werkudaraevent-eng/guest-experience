// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/main-wam/ui";
import type { GatherAnswer } from "@/lib/main-wam/titik";
import { mainWamApi } from "@/lib/routes";

/* The participant's phone while a titik kumpul is on: told first, read only when the app opens or the menu changes, and it stops. */

let path = "/wam2026";
const refresh = vi.fn();
const router = { refresh, push: () => undefined };
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => path }));
const { GatherWatch } = await import("./GatherWatch");
const { MyGatherNote } = await import("./MyGatherNote");

const point = { run: "00000000-0000-4000-8000-000000000001", name: "Stasiun Contoh" };
let permission: PermissionState;
let refuse: boolean;
let answer: GatherAnswer;
const watchPosition = vi.fn((ok: PositionCallback, no: PositionErrorCallback) => {
  if (refuse) no({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
  else ok({ coords: { latitude: -7.5, longitude: 112.5, accuracy: 12 } } as GeolocationPosition);
  return 1;
});
const sent = vi.fn();

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => {
  vi.useFakeTimers();
  path = "/wam2026"; permission = "prompt"; refuse = false; answer = { open: true, arrived: false };
  localStorage.clear(); watchPosition.mockClear(); sent.mockReset(); refresh.mockClear();
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { sent(url, JSON.parse(String(init.body))); return { ok: true, json: async () => ({ ok: true, data: answer }) }; });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { watchPosition, clearWatch: vi.fn() } });
  Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => ({ state: permission }) } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const ui = (on: typeof point | null = point) => <ToastProvider><GatherWatch point={on} /></ToastProvider>;
const settle = (ms = 1_000) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const position = { latitude: -7.5, longitude: 112.5, accuracy: 12 };

describe("GatherWatch", () => {
  it("does nothing at all without a point", async () => {
    permission = "granted";
    render(ui(null));
    await settle();
    expect(sent).not.toHaveBeenCalled();
    expect(watchPosition).not.toHaveBeenCalled();
  });

  it("says what the location is for before reading it, also when the phone already allows it for something else", async () => {
    permission = "granted";
    render(ui());
    await settle();
    expect(watchPosition).not.toHaveBeenCalled();
    expect(sent.mock.calls).toEqual([[mainWamApi.gather, { run: point.run, state: "izin" }]]);
    expect(screen.getByRole("dialog", { name: "Absen otomatis di Stasiun Contoh" })).toBeTruthy();
    // What is kept is said, also by whom: never that it is only for now.
    expect(screen.getByText("Catatan kehadiranmu disimpan panitia dan perusahaan. Koordinat HP-mu tidak disimpan.")).toBeTruthy();
    answer = { open: true, arrived: true, state: "sampai", at: "2027-01-05T07:12:00+07:00" };
    fireEvent.click(screen.getByRole("button", { name: "Izinkan lokasi" }));
    await settle();
    expect(sent).toHaveBeenLastCalledWith(mainWamApi.gather, { run: point.run, position });
    expect(screen.getByRole("dialog", { name: "Kamu sudah tercatat absen" })).toBeTruthy();
    expect(screen.getByText("Kamu masuk radius Stasiun Contoh. Tercatat jam 07.12, jadi tidak perlu absen lagi.")).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("the confirmation stays when the refreshed frame has no point left", async () => {
    answer = { open: true, arrived: true, state: "sampai", at: "2027-01-05T07:12:00+07:00" };
    const view = render(ui());
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Izinkan lokasi" }));
    await settle();
    view.rerender(ui(null));
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("who pressed the button outside the radius is told how far; a reading by itself says nothing", async () => {
    answer = { open: true, arrived: false, state: "jauh", distanceM: 850 };
    const view = render(ui());
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Izinkan lokasi" }));
    await settle();
    expect(screen.getByText(/^Jarakmu sekitar 850 m dari Stasiun Contoh\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nanti saja" }));
    await settle(30_000);
    path = "/wam2026/agenda"; view.rerender(ui()); await settle();
    expect(watchPosition).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("'Absen sekarang' on a session asks the phone at once, with the explanation on screen", async () => {
    render(<ToastProvider><GatherWatch point={point} /><MyGatherNote mine={{ sessionId: null, name: point.name, open: true, arrivedAt: null }} /></ToastProvider>);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Nanti saja" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Absen sekarang" }));
    await settle();
    expect(watchPosition).toHaveBeenCalledTimes(1);
  });

  describe("the tap on the notification (#absen)", () => {
    afterEach(() => window.history.replaceState(null, "", "/"));

    it("asks the phone at once with the explanation on screen, then says it is recorded", async () => {
      window.history.replaceState(null, "", "/wam2026#absen");
      let found: PositionCallback | undefined;
      watchPosition.mockImplementationOnce(ok => { found = ok; return 1; });
      answer = { open: true, arrived: true, state: "sampai", at: "2027-01-05T07:12:00+07:00" };
      render(ui());
      await settle(10);
      expect(watchPosition).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Lokasi HP dipakai untuk absen dan misi berpoin.")).toBeTruthy();
      expect(screen.getByText("Catatan kehadiranmu disimpan panitia dan perusahaan. Koordinat HP-mu tidak disimpan.")).toBeTruthy();
      expect(window.location.hash).toBe("");
      await act(async () => found?.({ coords: { latitude: -7.5, longitude: 112.5, accuracy: 12 } } as GeolocationPosition));
      await settle();
      expect(screen.getByRole("dialog", { name: "Kamu sudah tercatat absen" })).toBeTruthy();
      expect(watchPosition).toHaveBeenCalledTimes(1);
    });

    it("in an app that was open from before: reads the frame again and goes on once the point is there", async () => {
      const view = render(ui(null));
      window.history.replaceState(null, "", "/wam2026#absen");
      await act(async () => { window.dispatchEvent(new HashChangeEvent("hashchange")); });
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(watchPosition).not.toHaveBeenCalled();
      view.rerender(ui());
      await settle();
      expect(watchPosition).toHaveBeenCalledTimes(1);
    });

    it("does nothing for who is already recorded (no point for them)", async () => {
      window.history.replaceState(null, "", "/wam2026#absen");
      const view = render(ui(null));
      await settle(21_000);
      expect(screen.queryByRole("dialog")).toBeNull();
      view.rerender(ui(null));
      expect(watchPosition).not.toHaveBeenCalled();
    });

    it("where location is refused, says how to undo it", async () => {
      permission = "denied";
      window.history.replaceState(null, "", "/wam2026#absen");
      render(ui());
      await settle();
      expect(screen.getByRole("dialog", { name: "Lokasi belum diizinkan" })).toBeTruthy();
      expect(sent.mock.calls).toEqual([[mainWamApi.gather, { run: point.run, state: "ditolak" }]]);
    });
  });

  it("after the yes, reads by itself when the menu changes, at most every half minute, and stops once arrived", async () => {
    localStorage.setItem("mw-titik-setuju", "ya");
    permission = "granted";
    const view = render(ui());
    await settle();
    expect(watchPosition).toHaveBeenCalledTimes(1);
    path = "/wam2026/agenda"; view.rerender(ui()); await settle();
    expect(watchPosition).toHaveBeenCalledTimes(1);
    await settle(30_000);
    answer = { open: true, arrived: true, state: "sampai" };
    path = "/wam2026/momen"; view.rerender(ui()); await settle();
    expect(watchPosition).toHaveBeenCalledTimes(2);
    await settle(60_000);
    path = "/wam2026"; view.rerender(ui()); await settle();
    expect(watchPosition).toHaveBeenCalledTimes(2);
  });

  it("stops when panitia has finished the point", async () => {
    localStorage.setItem("mw-titik-setuju", "ya");
    answer = { open: false, arrived: false };
    const view = render(ui());
    await settle(40_000);
    path = "/wam2026/agenda"; view.rerender(ui()); await settle();
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("'Nanti saja' is respected for ten minutes, and nothing is read", async () => {
    const view = render(ui());
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Nanti saja" }));
    path = "/wam2026/agenda"; view.rerender(ui()); await settle(60_000);
    expect(screen.queryByRole("dialog")).toBeNull();
    await settle(10 * 60_000);
    path = "/wam2026"; view.rerender(ui()); await settle();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(watchPosition).not.toHaveBeenCalled();
  });

  it("a refusal is told to panitia once, and the person how to undo it once", async () => {
    permission = "denied";
    const view = render(ui());
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Mengerti" }));
    path = "/wam2026/agenda"; view.rerender(ui()); await settle(60_000);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sent.mock.calls).toEqual([[mainWamApi.gather, { run: point.run, state: "ditolak" }]]);
  });

  it("saying no to the system's own question counts as refused and is not asked again at once", async () => {
    refuse = true;
    const view = render(ui());
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Izinkan lokasi" }));
    await settle();
    expect(sent).toHaveBeenLastCalledWith(mainWamApi.gather, { run: point.run, state: "ditolak" });
    fireEvent.click(screen.getByRole("button", { name: "Mengerti" }));
    path = "/wam2026/agenda"; view.rerender(ui()); await settle(60_000);
    expect(watchPosition).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks nothing over a screen under a menu (something may be being filled in)", async () => {
    path = "/wam2026/kelola/pengumuman";
    render(ui());
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
