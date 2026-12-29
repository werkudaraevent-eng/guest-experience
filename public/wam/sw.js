// WAM's service worker (scope /wam/): makes the app installable, answers with a short offline
// page when there is no signal, and shows Notifikasi di HP (Web Push, 8 Nov 2026). Pages are
// personal, so nothing signed-in is cached.
const OFFLINE = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>WAM</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#FAFAF7;color:#1E2733;font-family:system-ui,sans-serif;text-align:center;padding:24px">
<div><h1 style="font-family:Georgia,serif;color:#1551A0;font-weight:600">WAM</h1><p>Tidak ada koneksi internet. Periksa sinyal lalu coba lagi.</p>
<button onclick="location.reload()" style="min-height:48px;padding:0 20px;border:0;border-radius:12px;background:#1551A0;color:#FAFAF7;font-weight:800;font-size:15px">Coba lagi</button></div></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});

// Notifikasi di HP (Web Push, the same transport FCM uses on the web; KONTRAK §9 #45). The server
// sends {title, body, url, tag, kind}; tapping opens `url` in WAM.
//  - tag: a notification with the same tag REPLACES the older one on the phone and rings again
//    (renotify), so "Jam berubah" for one session never stacks; announcements carry their own id.
//  - Every notification asks for sound and vibration, like a priority message (owner, 29 Dec 2026); the
//    three urgent kinds have their own pattern. The phone decides: since Android 8 the strength belongs to
//    the notification category in the phone's settings, and an iPhone ignores the pattern.
//  - kind also gives the one action button, only where the platform has actions (never on an iPhone:
//    Notification.maxActions is missing in WebKit).
//  - The app icon's badge follows the unread count (navigator.setAppBadge, installed apps).
const PRIORITY = [300, 120, 300];
const VIBRATE = { pengumuman: [300, 120, 300, 120, 300], jadwal: [320, 120, 320, 120, 320], kuis: [160, 80, 160, 80, 160] };
const vibration = kind => (Object.hasOwn(VIBRATE, kind) ? VIBRATE[kind] : PRIORITY);
const ACTION = { jadwal: { idn: "Lihat jadwal", en: "View schedule" }, pengumuman: { idn: "Baca", en: "Read" } };

const english = () => /^en/i.test((self.navigator && self.navigator.language) || "");

/** The unread count from the server, onto the app icon; nothing happens where badges are not supported or the person is signed out. */
async function updateBadge() {
  const nav = self.navigator;
  if (!nav || typeof nav.setAppBadge !== "function") return;
  try {
    const response = await fetch("/api/wam/acara/notifikasi/hitung", { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return;
    const unread = (await response.json()).data?.unread;
    if (typeof unread !== "number") return;
    if (unread > 0) await nav.setAppBadge(unread); else await nav.clearAppBadge();
  } catch { /* offline or signed out: the app sets it when opened */ }
}

/** The notification's options for a payload (a function of the payload and the platform, so it can be tested). */
function notificationOptions(data) {
  const kind = data.kind || "";
  const options = {
    body: data.body || "",
    icon: "/wam/icon-192.png",
    badge: "/wam/badge-96.png",
    tag: data.tag || undefined,
    // Chrome throws for renotify without a tag.
    renotify: Boolean(data.tag),
    silent: false,
    vibrate: vibration(kind),
    timestamp: Date.now(),
    data: { url: data.url || "/wam/notifications", kind },
  };
  const action = ACTION[kind];
  if (action && typeof Notification !== "undefined" && Number(Notification.maxActions) > 0) {
    options.actions = [{ action: "open", title: english() ? action.en : action.idn }];
  }
  return options;
}

/** The payload as an object, whatever arrives (JSON, plain text, nothing, a null). */
function payloadOf(event) {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { try { data = { body: event.data.text() }; } catch { data = {}; } }
  return data && typeof data === "object" ? data : {};
}

/** Asks the WAM window on screen to vibrate itself: there the page may, whatever the phone's notification category says. */
async function buzzOpenApp(data) {
  try {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const shown = windows.find(client => client.visibilityState === "visible" && isWam(client));
    if (shown) shown.postMessage({ type: "wam-buzz", pattern: vibration(data.kind || "") });
  } catch { /* the notification itself is already on its way */ }
}

// A push ALWAYS ends in a notification, whether or not WAM is open and whatever the payload says:
// the subscription is userVisibleOnly, and a browser that gets a push without a visible notification
// may revoke it. If the full options are refused, a plain one is shown instead.
self.addEventListener("push", event => {
  const data = payloadOf(event);
  const title = String(data.title || "WAM");
  const show = self.registration.showNotification(title, notificationOptions(data))
    .catch(() => self.registration.showNotification(title, { body: String(data.body || ""), icon: "/wam/icon-192.png", data: { url: data.url || "/wam/notifications" } }));
  event.waitUntil(Promise.all([show, updateBadge(), buzzOpenApp(data)]));
});

// The push service may give a phone a new address (or let the old one expire): subscribe again with
// the same key and tell the server, so the person keeps getting notifications without opening WAM.
function keyBytes(base64url) {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
async function renewSubscription(event) {
  try {
    const old = event.oldSubscription || null;
    let key = old && old.options && old.options.applicationServerKey;
    if (!key) {
      const response = await fetch("/api/wam/push", { credentials: "same-origin", cache: "no-store" });
      const publicKey = (await response.json()).data?.publicKey;
      if (!publicKey) return;
      key = keyBytes(publicKey);
    }
    const fresh = event.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const headers = { "Content-Type": "application/json" };
    await fetch("/api/wam/push", { method: "POST", credentials: "same-origin", headers, body: JSON.stringify({ subscription: fresh.toJSON(), device: "" }) });
    if (old && old.endpoint !== fresh.endpoint) await fetch("/api/wam/push", { method: "DELETE", credentials: "same-origin", headers, body: JSON.stringify({ endpoint: old.endpoint }) }).catch(() => undefined);
  } catch { /* signed out, offline: WAM renews it the next time it is opened (usePushDevice) */ }
}
self.addEventListener("pushsubscriptionchange", event => event.waitUntil(renewSubscription(event)));

/** A window of this app, in either of its addresses. */
function isWam(client) {
  try {
    const url = new URL(client.url);
    return url.origin === self.location.origin && /^\/(wam|wam2026)($|[/?#])/.test(url.pathname);
  } catch { return false; }
}

/** Asks an open WAM window to go to `url` itself (no reload); false when it does not answer in time (an older page). */
function handOver(client, url) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(false), 600);
    channel.port1.onmessage = () => { clearTimeout(timer); resolve(true); };
    try { client.postMessage({ type: "wam-open", url }, [channel.port2]); } catch { clearTimeout(timer); resolve(false); }
  });
}

/** Focuses an open WAM window at the exact screen, or opens the app there. */
async function openAt(target) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const client = windows.find(item => isWam(item) && "focus" in item);
  if (client) {
    try { await client.focus(); } catch { /* the window may be gone */ }
    if (await handOver(client, target)) return;
    if ("navigate" in client) { try { await client.navigate(target); return; } catch { /* open a new one */ } }
  }
  await self.clients.openWindow(target);
}

self.addEventListener("notificationclick", event => {
  event.notification.close();
  let url = new URL("/wam/notifications", self.location.origin).href;
  try {
    const target = new URL((event.notification.data && event.notification.data.url) || "/wam/notifications", self.location.origin);
    if (target.origin === self.location.origin) url = target.href;
  } catch { /* ignore malformed URL and use fallback */ }
  event.waitUntil(openAt(url));
});
