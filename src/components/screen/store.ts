"use client";

/*
 * Layar acara (prototipe, 15 Des 2026): the scenes of one event screen and which one is live, kept in this browser
 * (localStorage) and heard by every open tab (BroadcastChannel), so the operator page and the screen work side by side
 * without a server. A video file is kept in IndexedDB, so the screen tab can play what the operator picked.
 */

export type SceneKind = "video" | "image" | "qr" | "album" | "text";
export type Scene = {
  id: string; kind: SceneKind; title: string;
  /** video/image: a stored file's id; album: an address like /up/ctl/wall; qr: the address the code opens. */
  source: string;
  /** qr/text: the words on screen. */
  caption: string;
  /** Seconds in auto mode (a video that is not looping plays to its end). */
  seconds: number;
  loop?: boolean;
};
export type ScreenState = { scenes: Scene[]; live: string | null; auto: boolean; changedAt: number };

const KEY = "screen-demo-v1";
const CHANNEL = "screen-demo";
const empty: ScreenState = { scenes: [], live: null, auto: false, changedAt: 0 };

export function readScreen(): ScreenState {
  if (typeof window === "undefined") return empty;
  try { return { ...empty, ...JSON.parse(window.localStorage.getItem(KEY) ?? "null") }; } catch { return empty; }
}
export function writeScreen(next: ScreenState) {
  window.localStorage.setItem(KEY, JSON.stringify({ ...next, changedAt: Date.now() }));
  try { const channel = new BroadcastChannel(CHANNEL); channel.postMessage("changed"); channel.close(); } catch { /* old browser: storage event */ }
}
export function watchScreen(onChange: (state: ScreenState) => void): () => void {
  const load = () => onChange(readScreen());
  load();
  let channel: BroadcastChannel | null = null;
  try { channel = new BroadcastChannel(CHANNEL); channel.onmessage = load; } catch { /* */ }
  const storage = (event: StorageEvent) => { if (event.key === KEY) load(); };
  window.addEventListener("storage", storage);
  return () => { channel?.close(); window.removeEventListener("storage", storage); };
}
export const newId = () => Math.random().toString(36).slice(2, 10);

/* ---------- files (video, image) in IndexedDB ---------- */

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("screen-demo-files", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export async function saveFile(file: Blob): Promise<string> {
  const id = newId();
  const base = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = base.transaction("files", "readwrite");
    tx.objectStore("files").put(file, id);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
  return id;
}
export async function fileUrl(id: string): Promise<string | null> {
  const base = await db();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const get = base.transaction("files").objectStore("files").get(id);
    get.onsuccess = () => resolve(get.result as Blob | undefined); get.onerror = () => reject(get.error);
  });
  return blob ? URL.createObjectURL(blob) : null;
}
export async function removeFile(id: string) {
  const base = await db();
  base.transaction("files", "readwrite").objectStore("files").delete(id);
}
