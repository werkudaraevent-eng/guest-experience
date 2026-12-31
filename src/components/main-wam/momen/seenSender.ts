import { noteChange } from "@/lib/main-wam/changes";
import { createSeenQueue, refusedForGoodStatus, type SeenQueue } from "@/lib/main-wam/momen/seen";
import { mainWamApi } from "@/lib/routes";

/** The Timeline keeps its own list on the phone: both screens can be open at once and must not write over each other. */
export const TIMELINE_SEEN_KEY = "mw-momen-dilihat-timeline";

/** Ids that were in front in Instan since the app was opened, and who wants to know when the server has them. */
const here = new Set<string>();
const savedListeners = new Set<() => void>();
/**
 * What this phone knows before the server does. An answer read just before a mark arrived, or an old one the browser
 * shows again on Back, still calls such a photo unseen: Instan and its corner on the Timeline leave it out.
 */
export const seenHere = {
  add: (id: string) => { here.add(id.toLowerCase()); },
  has: (id: string) => here.has(id.toLowerCase()),
  clear: () => here.clear(),
  /** Called each time the server has taken marks of Instan. */
  onSaved: (listener: () => void) => { savedListeners.add(listener); return () => { savedListeners.delete(listener); }; },
};

/**
 * The queue of seen photos of one screen, at work until `close`: every few seconds, when the app goes to the background, when
 * the network is back and when the screen closes. A failed send stays queued (and in the phone's storage).
 */
export function openSeenQueue(key?: string): { queue: SeenQueue; close: () => void } {
  let storage: Storage | null = null;
  try { storage = window.localStorage; } catch { /* blocked: the queue lives in memory only */ }
  const queue = createSeenQueue(async (ids, keepalive) => {
    noteChange("POST");
    try {
      const response = await fetch(mainWamApi.photosSeen, { method: "POST", credentials: "same-origin", keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      noteChange("POST");
      if (response.ok && key === undefined) savedListeners.forEach(listener => listener());
      return response.ok || refusedForGoodStatus(response.status);
    } catch { return false; }
  }, storage, key);
  const timer = window.setInterval(() => void queue.flush(), 3000);
  const away = () => { if (document.visibilityState === "hidden") void queue.flush(true); };
  const leave = () => void queue.flush(true);
  const back = () => void queue.flush();
  document.addEventListener("visibilitychange", away);
  window.addEventListener("pagehide", leave);
  window.addEventListener("online", back);
  return {
    queue,
    close() {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", away); window.removeEventListener("pagehide", leave); window.removeEventListener("online", back);
      void queue.flush(true);
    },
  };
}
