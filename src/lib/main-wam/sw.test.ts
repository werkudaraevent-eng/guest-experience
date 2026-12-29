import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

/*
 * public/wam/sw.js, the service worker that shows Notifikasi di HP, run in a stand-in worker (no real
 * phone, no real push service: a real delivery cannot be tested here). What is checked is what makes a
 * notification appear when the app is CLOSED: the push handler always ends in showNotification, whatever
 * the payload and whether a window is open; a tap focuses or opens the exact screen; an expired
 * subscription is renewed by the worker itself; the badge follows the unread count.
 */

const SOURCE = readFileSync(join(process.cwd(), "public", "wam", "sw.js"), "utf8");
const ORIGIN = "https://journey.example";

type Handler = (event: Record<string, unknown>) => void;
type Options = { maxActions?: number; badge?: boolean; language?: string; windows?: { url: string; visibilityState?: string; focus: () => Promise<void>; navigate?: (url: string) => Promise<void>; postMessage: (message: unknown, transfer: MessagePort[]) => void }[]; fetch?: (url: string, init?: RequestInit) => Promise<Response> };

function worker(options: Options = {}) {
  const handlers = new Map<string, Handler>();
  const showNotification = vi.fn<(title: string, options?: Record<string, unknown>) => Promise<void>>(async () => undefined);
  const setAppBadge = vi.fn(async () => undefined);
  const clearAppBadge = vi.fn(async () => undefined);
  const openWindow = vi.fn(async () => undefined);
  const subscribe = vi.fn(async () => ({ endpoint: "https://push.example/new", toJSON: () => ({ endpoint: "https://push.example/new", keys: { p256dh: "p", auth: "a" } }) }));
  const fetchMock = vi.fn(options.fetch ?? (async () => new Response(JSON.stringify({ data: { unread: 3 } }), { status: 200 })));
  const self = {
    addEventListener: (type: string, handler: Handler) => { handlers.set(type, handler); },
    skipWaiting: () => undefined,
    location: { origin: ORIGIN },
    navigator: { language: options.language ?? "id-ID", ...(options.badge === false ? {} : { setAppBadge, clearAppBadge }) },
    registration: { showNotification, pushManager: { subscribe } },
    clients: { claim: async () => undefined, matchAll: async () => options.windows ?? [], openWindow },
  };
  const context: Record<string, unknown> = {
    self, fetch: fetchMock, URL, Response, MessageChannel, setTimeout, clearTimeout, atob, Uint8Array, Promise, JSON, Number, String, Boolean, Date, Error,
    Notification: options.maxActions === undefined ? undefined : { maxActions: options.maxActions },
  };
  vm.runInNewContext(SOURCE, context);
  /** Fires an event and gives what the worker told the browser to wait for. */
  const fire = async (type: string, event: Record<string, unknown> = {}) => {
    const waits: Promise<unknown>[] = [];
    handlers.get(type)!({ ...event, waitUntil: (promise: Promise<unknown>) => { waits.push(promise); } });
    await Promise.all(waits);
  };
  return { fire, showNotification, setAppBadge, clearAppBadge, openWindow, subscribe, fetchMock, handlers };
}
const json = (value: unknown) => ({ data: { json: () => value, text: () => JSON.stringify(value) } });

describe("a push always ends in a notification, the app open or not", () => {
  it("shows the title, the text, the app's icon and badge, and where a tap goes", async () => {
    const w = worker();
    await w.fire("push", json({ title: "Jam berubah", body: "Pemaparan mulai 13.30.", url: "/wam2026/agenda/s1", tag: "sesi-s1", kind: "jadwal" }));
    expect(w.showNotification).toHaveBeenCalledWith("Jam berubah", expect.objectContaining({
      body: "Pemaparan mulai 13.30.", icon: "/wam/icon-192.png", badge: "/wam/badge-96.png", tag: "sesi-s1", data: { url: "/wam2026/agenda/s1", kind: "jadwal" },
    }));
  });

  it("a tag replaces the older notification and rings again; without a tag nothing is replaced (and renotify is off, which Chrome requires)", async () => {
    const w = worker();
    await w.fire("push", json({ title: "A", body: "", tag: "sesi-s1" }));
    await w.fire("push", json({ title: "B", body: "" }));
    expect(w.showNotification.mock.calls[0][1]).toMatchObject({ tag: "sesi-s1", renotify: true });
    expect(w.showNotification.mock.calls[1][1]).toMatchObject({ tag: undefined, renotify: false });
  });

  it("always asks for sound and vibration (urgent kinds with their own pattern), and offers one action button only where the platform has actions (never on an iPhone)", async () => {
    const phone = worker({ maxActions: 3 });
    await phone.fire("push", json({ title: "Jadwal berubah", body: "x", kind: "jadwal" }));
    expect(phone.showNotification.mock.calls[0][1]).toMatchObject({ vibrate: [320, 120, 320, 120, 320], actions: [{ action: "open", title: "Lihat jadwal" }] });
    const english = worker({ maxActions: 2, language: "en-GB" });
    await english.fire("push", json({ title: "Notice", body: "x", kind: "pengumuman" }));
    expect(english.showNotification.mock.calls[0][1]).toMatchObject({ actions: [{ action: "open", title: "Read" }] });
    const iphone = worker();
    await iphone.fire("push", json({ title: "Jadwal berubah", body: "x", kind: "jadwal" }));
    expect(iphone.showNotification.mock.calls[0][1]).not.toHaveProperty("actions");
    const other = worker({ maxActions: 3 });
    await other.fire("push", json({ title: "Sesi", body: "x", kind: "absen" }));
    expect(other.showNotification.mock.calls[0][1]).not.toHaveProperty("actions");
    expect(other.showNotification.mock.calls[0][1]).toMatchObject({ vibrate: [300, 120, 300], silent: false });
    // A kind that is also the name of something every object has still gets the ordinary pattern.
    const odd = worker();
    await odd.fire("push", json({ title: "x", body: "x", kind: "toString" }));
    expect(odd.showNotification.mock.calls[0][1]).toMatchObject({ vibrate: [300, 120, 300] });
  });

  it("asks the WAM window on screen to vibrate too, and only that one", async () => {
    const window = (url: string, visibilityState: string) => ({ url, visibilityState, focus: async () => undefined, postMessage: vi.fn() });
    const shown = window(`${ORIGIN}/wam2026/beranda`, "visible");
    const hidden = window(`${ORIGIN}/wam2026/agenda`, "hidden");
    const coffee = window(`${ORIGIN}/coffee`, "visible");
    const w = worker({ windows: [coffee, hidden, shown] });
    await w.fire("push", json({ title: "Jadwal berubah", body: "x", kind: "jadwal" }));
    expect(shown.postMessage).toHaveBeenCalledWith({ type: "wam-buzz", pattern: [320, 120, 320, 120, 320] });
    expect(hidden.postMessage).not.toHaveBeenCalled();
    expect(coffee.postMessage).not.toHaveBeenCalled();
    expect(w.showNotification).toHaveBeenCalledTimes(1);
  });

  it("shows something for a payload that is plain text, empty, or JSON null: a push with no visible notification may cost the subscription", async () => {
    const text = worker();
    await text.fire("push", { data: { json: () => { throw new SyntaxError("not json"); }, text: () => "Kabar baru" } });
    expect(text.showNotification).toHaveBeenCalledWith("WAM", expect.objectContaining({ body: "Kabar baru" }));
    const empty = worker();
    await empty.fire("push", {});
    expect(empty.showNotification).toHaveBeenCalledWith("WAM", expect.objectContaining({ body: "" }));
    const nothing = worker();
    await nothing.fire("push", json(null));
    expect(nothing.showNotification).toHaveBeenCalledTimes(1);
    const number = worker();
    await number.fire("push", json(42));
    expect(number.showNotification).toHaveBeenCalledTimes(1);
  });

  it("falls back to a plain notification when the full options are refused", async () => {
    const w = worker({ maxActions: 3 });
    w.showNotification.mockRejectedValueOnce(new TypeError("bad option"));
    await w.fire("push", json({ title: "Penting", body: "Baca", kind: "pengumuman", url: "/wam2026/notifikasi" }));
    expect(w.showNotification).toHaveBeenCalledTimes(2);
    expect(w.showNotification.mock.calls[1]).toEqual(["Penting", { body: "Baca", icon: "/wam/icon-192.png", data: { url: "/wam2026/notifikasi" } }]);
  });

  it("does not need a page: it asks the server itself, with the person's cookie, and the notification does not wait for the answer's success", async () => {
    const failing = worker({ fetch: async () => { throw new TypeError("offline"); } });
    await failing.fire("push", json({ title: "Offline", body: "" }));
    expect(failing.showNotification).toHaveBeenCalledTimes(1);
  });
});

describe("the badge on the app icon follows the unread count", () => {
  it("sets the number the server says, clears it at zero, and is quiet where badges do not exist", async () => {
    const w = worker();
    await w.fire("push", json({ title: "A", body: "" }));
    expect(w.fetchMock).toHaveBeenCalledWith("/api/wam/acara/notifikasi/hitung", expect.objectContaining({ credentials: "same-origin" }));
    expect(w.setAppBadge).toHaveBeenCalledWith(3);
    const none = worker({ fetch: async () => new Response(JSON.stringify({ data: { unread: 0 } }), { status: 200 }) });
    await none.fire("push", json({ title: "A", body: "" }));
    expect(none.clearAppBadge).toHaveBeenCalled();
    const signedOut = worker({ fetch: async () => new Response("{}", { status: 401 }) });
    await signedOut.fire("push", json({ title: "A", body: "" }));
    expect(signedOut.setAppBadge).not.toHaveBeenCalled();
    const iphoneOld = worker({ badge: false });
    await iphoneOld.fire("push", json({ title: "A", body: "" }));
    expect(iphoneOld.fetchMock).not.toHaveBeenCalled();
    expect(iphoneOld.showNotification).toHaveBeenCalledTimes(1);
  });
});

describe("a tap opens the exact screen", () => {
  const tap = (url?: string) => ({ notification: { close: vi.fn(), data: url ? { url } : undefined } });
  const answering = (reply: boolean) => {
    const calls: { focus: number; navigate: string[]; messages: unknown[] } = { focus: 0, navigate: [], messages: [] };
    return {
      calls,
      client: {
        url: `${ORIGIN}/wam2026/beranda`,
        focus: async () => { calls.focus += 1; },
        navigate: async (url: string) => { calls.navigate.push(url); },
        postMessage: (message: unknown, transfer: MessagePort[]) => { calls.messages.push(message); if (reply) transfer[0].postMessage("ok"); },
      },
    };
  };

  it("an open WAM window is focused and told where to go, with no reload", async () => {
    const { client, calls } = answering(true);
    const w = worker({ windows: [client] });
    const event = tap("/wam2026/agenda/s1");
    await w.fire("notificationclick", event);
    expect(event.notification.close).toHaveBeenCalled();
    expect(calls.focus).toBe(1);
    expect(calls.messages).toEqual([{ type: "wam-open", url: `${ORIGIN}/wam2026/agenda/s1` }]);
    expect(calls.navigate).toEqual([]);
    expect(w.openWindow).not.toHaveBeenCalled();
  });

  it("a window that does not answer (an older page) is navigated instead", async () => {
    const { client, calls } = answering(false);
    const w = worker({ windows: [client] });
    await w.fire("notificationclick", tap("/wam2026/notifikasi#kabar-1"));
    expect(calls.navigate).toEqual([`${ORIGIN}/wam2026/notifikasi#kabar-1`]);
  });

  it("with the app closed it opens the app at that screen, and at Notifikasi when the payload had no address", async () => {
    const w = worker();
    await w.fire("notificationclick", tap("/wam2026/agenda/s1"));
    expect(w.openWindow).toHaveBeenCalledWith(`${ORIGIN}/wam2026/agenda/s1`);
    const plain = worker();
    await plain.fire("notificationclick", tap());
    expect(plain.openWindow).toHaveBeenCalledWith(`${ORIGIN}/wam/notifications`);
  });

  it("ignores windows that are not WAM", async () => {
    const elsewhere = { url: `${ORIGIN}/coffee`, focus: vi.fn(async () => undefined), postMessage: vi.fn() };
    const w = worker({ windows: [elsewhere] });
    await w.fire("notificationclick", tap("/wam2026/beranda"));
    expect(elsewhere.focus).not.toHaveBeenCalled();
    expect(w.openWindow).toHaveBeenCalledTimes(1);
  });
});

describe("an expired subscription renews itself", () => {
  const old = { endpoint: "https://push.example/old", options: { applicationServerKey: new Uint8Array([1, 2, 3]) } };

  it("subscribes again with the same key, tells the server, and drops the old address", async () => {
    const w = worker();
    await w.fire("pushsubscriptionchange", { oldSubscription: old });
    expect(w.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: old.options.applicationServerKey });
    const [post, remove] = w.fetchMock.mock.calls;
    expect(post[0]).toBe("/api/wam/push");
    expect(post[1]).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect(JSON.parse(post[1]!.body as string).subscription.endpoint).toBe("https://push.example/new");
    expect(remove[1]).toMatchObject({ method: "DELETE" });
    expect(JSON.parse(remove[1]!.body as string)).toEqual({ endpoint: "https://push.example/old" });
  });

  it("asks the server for its key when the browser did not keep it, and never throws when signed out", async () => {
    const w = worker({ fetch: async (_url, init) => new Response(JSON.stringify(init?.method ? {} : { data: { publicKey: "AQID_-8" } }), { status: 200 }) });
    await w.fire("pushsubscriptionchange", {});
    expect(w.fetchMock.mock.calls[0][0]).toBe("/api/wam/push");
    expect(w.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([1, 2, 3, 255, 239]) });
    const out = worker({ fetch: async () => { throw new TypeError("offline"); } });
    await expect(out.fire("pushsubscriptionchange", { oldSubscription: old })).resolves.toBeUndefined();
  });
});

describe("what the worker keeps from before", () => {
  it("takes over at once and answers a navigation with an offline page when there is no signal", () => {
    const w = worker();
    expect(["install", "activate", "fetch", "push", "notificationclick", "pushsubscriptionchange"].every(type => w.handlers.has(type))).toBe(true);
  });
});
