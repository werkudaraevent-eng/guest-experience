"use client";

/*
 * Prototype only (10 Dec 2026): the wishes live in this browser (localStorage) and every open tab hears a new one at once
 * (BroadcastChannel), so the phone page and the Wishing Wall can be tried side by side without a server.
 */

import type { Wish } from "./source";

const KEY = "wishing-demo-v1";
const CHANNEL = "wishing-demo";

const SAMPLE: Wish[] = [
  { id: "s1", name: "Tim Creative", message: "Semoga damai Natal hadir di setiap rumah, dan kita terus berbagi kehangatan.", photo: "/dev/wishing/kv.png", at: 1 },
  { id: "s2", name: "Rina · Finance", message: "Selamat Natal! Sehat selalu untuk kita semua.", photo: null, at: 2 },
  { id: "s3", name: "Budi · Event", message: "Terima kasih untuk tahun yang luar biasa. Sampai jumpa di 2027!", photo: null, at: 3 },
  { id: "s4", name: "Werkudara Group", message: "Sepotong hangat, sehati berbagi.", photo: null, at: 4 },
];

export function readWishes(): Wish[] {
  if (typeof window === "undefined") return SAMPLE;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) as Wish[] : SAMPLE;
  } catch { return SAMPLE; }
}

function write(list: Wish[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  try { new BroadcastChannel(CHANNEL).postMessage("changed"); } catch { /* old browser: other tabs see it on the storage event */ }
}

export function addWish(wish: Omit<Wish, "id" | "at">): Wish {
  const made: Wish = { ...wish, id: crypto.randomUUID(), at: Date.now() };
  const list = [...readWishes(), made];
  try { write(list); } catch {
    // The browser's storage is full (photos are large): keep the newest ones.
    write(list.slice(-12));
  }
  return made;
}

/** Changes one wish's words, name and whether the name shows (the prototype's "Ubah harapanku"). */
export function updateWish(id: string, patch: Pick<Wish, "message" | "name" | "showName">): Wish | null {
  let changed: Wish | null = null;
  write(readWishes().map(wish => wish.id === id ? (changed = { ...wish, ...patch }) : wish));
  return changed;
}
export function hideWish(id: string, hidden: boolean) { write(readWishes().map(wish => wish.id === id ? { ...wish, hidden } : wish)); }
export function resetWishes() { window.localStorage.removeItem(KEY); try { new BroadcastChannel(CHANNEL).postMessage("changed"); } catch { /* */ } }

/** Calls `onChange` whenever another tab (or this one) changes the wishes. */
export function listenWishes(onChange: () => void): () => void {
  let channel: BroadcastChannel | null = null;
  try { channel = new BroadcastChannel(CHANNEL); channel.onmessage = onChange; } catch { /* */ }
  const storage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) onChange(); };
  window.addEventListener("storage", storage);
  return () => { channel?.close(); window.removeEventListener("storage", storage); };
}
