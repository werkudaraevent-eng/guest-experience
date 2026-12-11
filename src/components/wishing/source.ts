"use client";

import { openPhoto, uploadPhoto } from "@/components/gallery/upload-client";
import { adminRequest } from "@/components/admin/shared/api";
import { upApi } from "@/lib/routes";
import type { MyWish, WallFeed } from "@/lib/up/album";
import { addWish, listenWishes, readWishes, updateWish } from "./demo-store";
import type { Feedback, WallShow } from "@/lib/up/album";

/** The prototype keeps this phone's own wish here (the real album knows it by a cookie). */
const DEMO_MINE = "wishing-demo-mine";

/** One wish as the phone and the wall draw it. `showName: false`: the name stays with the organisers, off the wall. */
export type Wish = { id: string; name: string; message: string; photo: string | null; at: number; showName?: boolean; hidden?: boolean };
export type Outgoing = { message: string; name: string; showName: boolean; photo: Picked | null; feedback?: Feedback };
/** A photo picked on the phone: a small preview to show, and the file to send (an iPhone's HEIC already turned into JPEG). */
export type Picked = { preview: string; file: File };

/**
 * Where the Wishing Corner and the Wishing Wall get and send their wishes: an album on the server (/up/<album>), or, for the
 * prototype in /dev-preview, this browser alone.
 */
export type WishSource = {
  /** Calls back with the wishes on the wall now, newest first, and how many there are in all; returns how to stop. */
  /** `show`: what the wall plays, set in the admin (11 Dec 2026); left out by the prototype. */
  watch(onChange: (wishes: Wish[], total: number, show?: WallShow, video?: string | null) => void): () => void;
  send(wish: Outgoing): Promise<void>;
  /** The wish this phone already sent (one per phone), or null. */
  mine(): Promise<Wish | null>;
  /** Changes this phone's own wish: words, name, whether the name shows (its photo stays). */
  change(wish: Omit<Outgoing, "photo">): Promise<Wish>;
};

/** Opens a picked photo once: a preview the phone shows, and what to send. */
export async function pickPhoto(file: File): Promise<Picked> {
  const { bitmap, original } = await openPhoto(file);
  try {
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { preview: canvas.toDataURL("image/jpeg", 0.8), file: original };
  } finally { bitmap.close(); }
}

/** The wall asks this often while it is on screen. */
const POLL_MS = 4000;

/** An album on the server: sending goes through its address; the wall asks every few seconds while it is on screen
 * (`every`; a phone, which only shows the count, asks less often). */
export function albumSource(slug: string, every: number = POLL_MS): WishSource {
  return {
    watch(onChange) {
      let stopped = false;
      let timer = 0;
      const load = async () => {
        if (stopped) return;
        if (document.visibilityState === "visible") {
          try {
            const feed = (await adminRequest<WallFeed>(upApi.wall(slug))).data!;
            if (!stopped) onChange(feed.items.map(item => ({
              id: item.id, message: item.message, at: Date.parse(item.at), photo: item.photo?.large ?? null,
              name: item.name ?? "", showName: item.name !== null,
            })), feed.total, feed.show, feed.video ?? null);
          } catch { /* the next round tries again; the wall keeps what it shows */ }
        }
        if (!stopped) timer = window.setTimeout(load, every);
      };
      void load();
      const back = () => { if (document.visibilityState === "visible") { window.clearTimeout(timer); void load(); } };
      document.addEventListener("visibilitychange", back);
      return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener("visibilitychange", back); };
    },
    async send(wish) {
      const words = { message: wish.message, name: wish.name, showName: wish.showName, ...(wish.feedback ? { feedback: wish.feedback } : {}) };
      if (wish.photo) await uploadPhoto(wish.photo.file, { start: upApi.start(slug), complete: id => upApi.complete(slug, id) }, { wish: words });
      else await adminRequest(upApi.wish(slug), { method: "POST", body: JSON.stringify(words) });
    },
    async mine() {
      const own = (await adminRequest<MyWish | null>(upApi.mine(slug))).data;
      return own ? asWish(own) : null;
    },
    async change(wish) {
      return asWish((await adminRequest<MyWish>(upApi.mine(slug), { method: "PATCH", body: JSON.stringify(wish) })).data!);
    },
  };
}
const asWish = (own: MyWish): Wish => ({ id: own.id, message: own.message, name: own.name, showName: own.showName, photo: own.photo, at: Date.now() });

/** The prototype: wishes in this browser, heard by every open tab. */
export function demoSource(): WishSource {
  return {
    watch(onChange) {
      const load = () => {
        const list = readWishes().filter(wish => !wish.hidden).sort((a, b) => b.at - a.at);
        onChange(list, list.length);
      };
      load();
      return listenWishes(load);
    },
    async send(wish) {
      await new Promise(resolve => setTimeout(resolve, 500));
      const sent = addWish({ name: wish.name, message: wish.message, photo: wish.photo?.preview ?? null, showName: wish.showName });
      window.localStorage.setItem(DEMO_MINE, sent.id);
    },
    async mine() {
      const id = window.localStorage.getItem(DEMO_MINE);
      return readWishes().find(wish => wish.id === id) ?? null;
    },
    async change(wish) {
      await new Promise(resolve => setTimeout(resolve, 400));
      const id = window.localStorage.getItem(DEMO_MINE);
      const changed = updateWish(id ?? "", wish);
      if (!changed) throw new Error("Harapanmu tidak ditemukan di HP ini.");
      return changed;
    },
  };
}
