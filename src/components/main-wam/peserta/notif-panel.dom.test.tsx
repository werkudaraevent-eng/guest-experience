import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { pushDiagnosis } from "@/lib/pra-wam/push";
import { NotificationPanel } from "./saya/NotificationPanel";
import type { PushState, usePushDevice } from "./usePushDevice";

/*
 * Pengaturan → Notifikasi, "Detail notifikasi" (KONTRAK §9 #45): the device line, ONE message only when
 * the device cannot, Aktifkan notifikasi from a tap, the tests, and the closed-app test with its
 * countdown, question and causes. No phone is involved: the hook is a stand-in.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026" }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const IPHONE_SAFARI = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1`;
const IPHONE_ICON = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`;

function push(state: PushState, userAgent: string, standalone = false, over: Partial<ReturnType<typeof usePushDevice>> = {}, hasPush = true): ReturnType<typeof usePushDevice> {
  return {
    state, diagnosis: pushDiagnosis({ userAgent, standalone, hasPush }), busy: false, message: null,
    enable: vi.fn(async () => true), disable: vi.fn(async () => undefined), test: vi.fn(async () => undefined), testClosed: vi.fn(async () => ({ delay: 15 })), ...over,
  };
}
const panel = (device: ReturnType<typeof usePushDevice>, onHow = vi.fn()) => render(<NotificationPanel push={device} onHow={onHow} />);

describe("what the panel says about this phone", () => {
  it("a phone that can: its line and 'Aktif di HP ini', and no warning of any kind", () => {
    panel(push("on", IPHONE_ICON("17_4"), true));
    expect(screen.getByText("iPhone · iOS 17.4")).toBeTruthy();
    expect(screen.getByText("Aktif di HP ini")).toBeTruthy();
    expect(screen.queryByText(/butuh iOS|tidak bisa menerima|terlalu lama|Pasang WAM/)).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("iOS below 16.4 says its version and the minimum, with the way to update, and offers nothing to turn on", () => {
    panel(push("ios-old", IPHONE_SAFARI("15_7")));
    expect(screen.getByText("iPhone · iOS 15.7 · Safari")).toBeTruthy();
    expect(screen.getByText(/iOS kamu 15.7: notifikasi butuh iOS 16.4 atau lebih baru\. Perbarui di Pengaturan > Umum > Pembaruan Perangkat Lunak; sampai itu, kabar tetap masuk lewat lonceng di aplikasi\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aktifkan notifikasi" })).toBeNull();
    expect(screen.queryByText("Tes notifikasi")).toBeNull();
  });

  it("a Safari tab on iOS 16.4 or newer is told to add WAM to the Home Screen, with the pictured steps", () => {
    panel(push("ios-install", IPHONE_SAFARI("17_4")));
    expect(screen.getByText("Pasang WAM ke layar utama dulu")).toBeTruthy();
    expect(screen.getByText(/hanya bisa masuk lewat WAM yang dipasang di layar utama/)).toBeTruthy();
    // The steps carry their drawings.
    expect(screen.getAllByRole("img").length).toBeGreaterThan(0);
  });

  it("an in-app browser is named and sent to the real one", () => {
    panel(push("in-app", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/21C62 Instagram 320.0"));
    expect(screen.getByText(/Kamu membuka WAM di dalam Instagram/)).toBeTruthy();
    expect(screen.getByText(/salin alamatnya ke Safari/)).toBeTruthy();
  });

  it("an old browser is told to update", () => {
    panel(push("browser-old", "Mozilla/5.0 (Linux; Android 6.0) AppleWebKit/537.36 Chrome/70.0 Mobile Safari/537.36", false, {}, false));
    expect(screen.getByText(/Chrome di HP ini terlalu lama untuk notifikasi/)).toBeTruthy();
  });
});

describe("turning them on", () => {
  it("asks the phone only when 'Aktifkan notifikasi' is tapped, and 'Cara pasang' opens the guide", () => {
    const device = push("off", ANDROID);
    const onHow = vi.fn();
    panel(device, onHow);
    expect(device.enable).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Aktifkan notifikasi" }));
    expect(device.enable).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cara pasang aplikasi dan aktifkan notifikasi" }));
    expect(onHow).toHaveBeenCalled();
  });

  it("denied: says so and shows how to open the permission again in the system", () => {
    panel(push("denied", ANDROID));
    expect(screen.getByText("Notifikasi diblokir di HP ini")).toBeTruthy();
    // The steps follow the browser the test runs in (a computer); on an Android they say Setelan Android.
    expect(screen.getByText(/^Terblokir\?/)).toBeTruthy();
  });

  it("on: the test button sends one, and the switch turns them off", () => {
    const device = push("on", ANDROID);
    panel(device);
    fireEvent.click(screen.getByRole("button", { name: "Kirim tes" }));
    expect(device.test).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("switch", { name: "Notifikasi di HP" }));
    expect(device.disable).toHaveBeenCalled();
  });
});

describe("Supaya bunyi dan getar", () => {
  it("says what to set on this kind of phone, only once notifications are on", () => {
    for (const [ua, standalone, expected] of [[ANDROID, false, /tekan lama notifikasi WAM/], [IPHONE_ICON("17_4"), true, /Selalu Putar/]] as const) {
      const view = panel(push("on", ua, standalone));
      expect(within(view.container).getByText("Supaya bunyi dan getar")).toBeTruthy();
      expect(within(view.container).getByText(expected)).toBeTruthy();
      view.unmount();
    }
    panel(push("off", ANDROID));
    expect(screen.queryByText("Supaya bunyi dan getar")).toBeNull();
  });
});

describe("Tes dengan aplikasi ditutup", () => {
  it("counts down 'Tutup aplikasi sekarang dan kunci layar', then asks 'Sudah muncul?' after the push had its time", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2027-01-05T10:00:00+07:00"));
    const device = push("on", ANDROID);
    panel(device);
    fireEvent.click(screen.getByRole("button", { name: "Tes dengan aplikasi ditutup" }));
    await waitFor(() => expect(device.testClosed).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Tutup aplikasi sekarang dan kunci layar. Notifikasi dikirim dalam 15 detik.")).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.getByText(/dikirim dalam 5 detik/)).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(5_500); });
    expect(screen.getByText("Notifikasi sedang dikirim…")).toBeTruthy();
    expect(screen.queryByText("Sudah muncul?")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    expect(screen.getByText("Sudah muncul?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ya, muncul" }));
    expect(screen.getByText("Bagus: notifikasi sampai walau aplikasi tertutup.")).toBeTruthy();
  });

  it("is right even if the page was asleep: the countdown follows the clock, not the ticks", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    vi.setSystemTime(new Date("2027-01-05T10:00:00+07:00"));
    const device = push("on", ANDROID);
    panel(device);
    fireEvent.click(screen.getByRole("button", { name: "Tes dengan aplikasi ditutup" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    // The phone slept for a minute and the page wakes up: one tick, and it asks.
    await act(async () => { vi.setSystemTime(new Date("2027-01-05T10:01:00+07:00")); await vi.advanceTimersByTimeAsync(500); });
    expect(screen.getByText("Sudah muncul?")).toBeTruthy();
  });

  it("'Tidak muncul' lists the causes that fit the system: Android battery, iPhone Focus, a computer's browser", () => {
    for (const [ua, state, standalone, expected] of [
      [ANDROID, "on", false, /Penghemat baterai membatasi Chrome atau WAM/],
      [IPHONE_ICON("17_4"), "on", true, /Mode Fokus atau Jangan Ganggu menyala/],
      ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36", "on", false, /Browser harus sedang berjalan/],
    ] as const) {
      const view = render(<NotificationPanel push={push(state, ua, standalone)} onHow={vi.fn()} closed={{ step: "no" }} />);
      const causes = within(within(view.container).getByText("Kemungkinan penyebabnya").parentElement!).getAllByRole("listitem");
      expect(causes).toHaveLength(4);
      expect(within(view.container).getByText(expected)).toBeTruthy();
      expect(within(view.container).getByText(/Masih belum\? Matikan notifikasi di sini/)).toBeTruthy();
      view.unmount();
    }
  });

  it("says what went wrong when the server refuses (no phone on, too often)", async () => {
    const { MwRequestError } = await import("./request");
    const device = push("on", ANDROID, false, { testClosed: vi.fn(async () => { throw new MwRequestError("Terlalu sering. Tunggu beberapa menit lalu coba lagi.", 429); }) });
    panel(device);
    fireEvent.click(screen.getByRole("button", { name: "Tes dengan aplikasi ditutup" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText(/Tutup aplikasi sekarang/)).toBeNull();
  });
});
