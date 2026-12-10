"use client";

import { openPhoto, uploadPhoto } from "@/components/gallery/upload-client";
import { adminRequest } from "@/components/admin/shared/api";
import { upApi } from "@/lib/routes";
import type { WallFeed } from "@/lib/up/album";
import { addWish, listenWishes, readWishes } from "./demo-store";

/** One wish as the phone and the wall draw it. `showName: false`: the name stays with the organisers, off the wall. */
export type Wish = { id: string; name: string; message: string; photo: string | null; at: number; showName?: boolean; hidden?: boolean };
export type Outgoing = { message: string; name: string; showName: boolean; photo: Picked | null };
/** A photo picked on the phone: a small preview to show, and the file to send (an iPhone's HEIC already turned into JPEG). */
export type Picked = { preview: string; file: File };

/**
 * Where the Wishing Corner and the Wishing Wall get and send their wishes: an album on the server (/up/<album>), or, for the
 * prototype in /dev-preview, this browser alone.
 */
export type WishSource = {
  /** Calls back with the wishes on the wall now, newest first, and how many there are in all; returns how to stop. */
  watch(onChange: (wishes: Wish[], total: number) => void): () => void;
  send(wish: Outgoing): Promise<void>;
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
            })), feed.total);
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
      const words = { message: wish.message, name: wish.name, showName: wish.showName };
      if (wish.photo) await uploadPhoto(wish.photo.file, { start: upApi.start(slug), complete: id => upApi.complete(slug, id) }, { wish: words });
      else await adminRequest(upApi.wish(slug), { method: "POST", body: JSON.stringify(words) });
    },
  };
}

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
      addWish({ name: wish.name, message: wish.message, photo: wish.photo?.preview ?? null, showName: wish.showName });
    },
  };
}
