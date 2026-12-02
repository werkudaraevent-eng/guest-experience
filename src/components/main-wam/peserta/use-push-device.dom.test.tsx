import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { praWamApi } from "@/lib/routes";

/*
 * usePushDevice (KONTRAK §9 #45): what it makes of this phone, the subscription that expired and is
 * renewed without a tap, one the person turned off that is never renewed behind their back, and the
 * two tests. The phone, the push service and the server are stand-ins.
 */

const mwRequest = vi.fn();
vi.mock("./request", async importOriginal => ({ ...(await importOriginal<typeof import("./request")>()), mwRequest: (...args: unknown[]) => mwRequest(...args) }));
const { usePushDevice } = await import("./usePushDevice");

const subscription = (endpoint: string) => ({ endpoint, toJSON: () => ({ endpoint, keys: { p256dh: "p".repeat(20), auth: "a".repeat(10) } }), unsubscribe: vi.fn(async () => true) });
let existing: ReturnType<typeof subscription> | null;
const subscribe = vi.fn(async () => subscription("https://push.example/fresh"));
let permission: NotificationPermission;

beforeEach(() => {
  existing = null; permission = "granted";
  subscribe.mockClear(); mwRequest.mockReset();
  mwRequest.mockImplementation(async (url: string) => (url === praWamApi.push ? { data: { publicKey: "AQID_-8" }, message: "" } : { data: null, message: "" }));
  const registration = { pushManager: { getSubscription: async () => existing, subscribe } };
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: async () => registration, register: async () => registration } });
  Object.defineProperty(window, "PushManager", { configurable: true, value: class {} });
  Object.defineProperty(window, "Notification", { configurable: true, value: { get permission() { return permission; }, requestPermission: async () => permission } });
  window.localStorage.clear();
});
afterEach(() => { cleanup(); });

const posts = () => mwRequest.mock.calls.filter(([url, init]) => url === praWamApi.push && init?.method === "POST");

describe("the phone's state", () => {
  it("a phone with its subscription is on, and the server's list is kept in step", async () => {
    existing = subscription("https://push.example/old");
    const { result } = renderHook(() => usePushDevice());
    await waitFor(() => expect(result.current.state).toBe("on"));
    expect(posts()).toHaveLength(1);
    expect(window.localStorage.getItem("mw-push")).toBe("on");
    // It read what this phone is, from the browser's own user agent (jsdom: not a phone).
    expect(result.current.diagnosis).not.toBeNull();
  });

  it("an expired subscription of a phone that had notifications on is renewed at once, without a tap", async () => {
    window.localStorage.setItem("mw-push", "on");
    const { result } = renderHook(() => usePushDevice());
    await waitFor(() => expect(result.current.state).toBe("on"));
    expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([1, 2, 3, 255, 239]) });
    expect(posts()[0][1].json.subscription.endpoint).toBe("https://push.example/fresh");
  });

  it("never renews one the person turned off, nor one that was never turned on here", async () => {
    window.localStorage.setItem("mw-push", "off");
    const off = renderHook(() => usePushDevice());
    await waitFor(() => expect(off.result.current.state).toBe("off"));
    off.unmount();
    window.localStorage.clear();
    const never = renderHook(() => usePushDevice());
    await waitFor(() => expect(never.result.current.state).toBe("off"));
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("a withdrawn permission is 'denied', not off", async () => {
    permission = "denied";
    const { result } = renderHook(() => usePushDevice());
    await waitFor(() => expect(result.current.state).toBe("denied"));
  });

  it("Aktifkan asks the phone, subscribes, tells the server and remembers; turning off forgets and is never undone behind the back", async () => {
    permission = "default";
    const { result } = renderHook(() => usePushDevice());
    await waitFor(() => expect(result.current.state).toBe("off"));
    permission = "granted";
    let ok = false;
    await act(async () => { ok = await result.current.enable(); });
    expect(ok).toBe(true);
    expect(result.current.state).toBe("on");
    expect(window.localStorage.getItem("mw-push")).toBe("on");
    existing = subscription("https://push.example/fresh");
    await act(async () => { await result.current.disable(); });
    expect(existing.unsubscribe).toHaveBeenCalled();
    expect(window.localStorage.getItem("mw-push")).toBe("off");
    expect(result.current.state).toBe("off");
  });
});

describe("the tests", () => {
  it("'Kirim tes' says how many devices it reached", async () => {
    existing = subscription("https://push.example/old");
    mwRequest.mockImplementation(async (url: string) => (url === praWamApi.push ? { data: { publicKey: "AQID_-8" }, message: "" } : url === praWamApi.pushTest ? { data: { sent: 2, failed: 0, phones: 2 }, message: "" } : { data: null, message: "" }));
    const { result } = renderHook(() => usePushDevice());
    await waitFor(() => expect(result.current.state).toBe("on"));
    await act(async () => { await result.current.test(); });
    expect(result.current.message).toEqual({ tone: "success", text: "Terkirim ke 2 perangkat. Notifikasinya muncul dalam beberapa detik." });
  });

  it("'Tes dengan aplikasi ditutup' asks the server to send later, and returns the wait", async () => {
    existing = subscription("https://push.example/old");
    mwRequest.mockImplementation(async (url: string) => (url === praWamApi.push ? { data: { publicKey: "AQID_-8" }, message: "" } : url === praWamApi.pushTestLater ? { data: { delay: 15 }, message: "" } : { data: null, message: "" }));
    const { result } = renderHook(() => usePushDevice());
    await waitFor(() => expect(result.current.state).toBe("on"));
    let answer: { delay: number } | null = null;
    await act(async () => { answer = await result.current.testClosed(); });
    expect(answer).toEqual({ delay: 15 });
    expect(mwRequest).toHaveBeenCalledWith(praWamApi.pushTestLater, { method: "POST" });
  });

  it("a preview pretends to be a device and asks nothing of the phone or the server", async () => {
    const { result } = renderHook(() => usePushDevice({ preview: "ios-old", previewUserAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 Version/15.7 Mobile/15E148 Safari/604.1" }));
    await waitFor(() => expect(result.current.diagnosis?.osVersion).toBe("15.7"));
    expect(result.current.state).toBe("ios-old");
    expect(mwRequest).not.toHaveBeenCalled();
  });
});
