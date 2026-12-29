import { noteChange } from "@/lib/main-wam/changes";
import { createSeenQueue, refusedForGoodStatus, type SeenQueue } from "@/lib/main-wam/momen/seen";
import { mainWamApi } from "@/lib/routes";

/** The Timeline keeps its own list on the phone: both screens can be open at once and must not write over each other. */
export const TIMELINE_SEEN_KEY = "mw-momen-dilihat-timeline";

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
