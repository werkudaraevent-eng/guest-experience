"use client";

import { adminRequest } from "@/components/admin/shared/api";
import { screenApi } from "@/lib/routes";
import type { EventScreen, Scene, SceneInput } from "@/lib/tv/event-screen";
import { fileUrl as storedUrl, newId, readScreen, removeFile, saveFile, watchScreen, writeScreen } from "./store";

/*
 * Where the event screen's panel and screen read and change their scenes (15 Des 2026): the server (Admin TV > Layar acara,
 * /screen/<alamat>) or, for the prototype, this browser.
 */
export type ScreenView = Pick<EventScreen, "title" | "live" | "auto" | "changedAt" | "scenes">;
export type ScreenSource = {
  watch(onChange: (screen: ScreenView | null) => void): () => void;
  setLive(id: string | null): Promise<void>;
  setAuto(auto: boolean): Promise<void>;
  next(): Promise<void>;
  reorder(ids: string[]): Promise<void>;
  remove(scene: Scene): Promise<void>;
  /** `files`: one video, or one or more pictures (a slideshow). */
  add(input: SceneInput, files: File[], onProgress: (share: number) => void): Promise<void>;
  /** The screen moves on by itself (auto mode, a video that ended), only if `from` is still live. */
  advance(from: string): Promise<void>;
  /** Where the screen loads one of a scene's files (an entry of `scene.files`). */
  fileUrl(ref: string): Promise<string | null>;
};

/** Sends a file straight to storage with its progress (0 to 1). */
function putFile(url: string, file: File, onProgress: (share: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("Unggah berkas gagal. Coba lagi."));
    request.onerror = () => reject(new Error("Koneksi terputus saat mengunggah. Coba lagi."));
    request.send(file);
  });
}

/** The operator's panel in Admin TV: reads the screen every 3 s, changes it through the admin API. */
export function adminScreenSource(id: string): ScreenSource {
  let push: ((screen: ScreenView | null) => void) | null = null;
  const load = async () => { const screen = (await adminRequest<EventScreen>(screenApi.adminScreen(id))).data ?? null; push?.(screen); return screen; };
  const patch = async (body: object) => { push?.((await adminRequest<EventScreen>(screenApi.adminScreen(id), { method: "PATCH", body: JSON.stringify(body) })).data ?? null); };
  return {
    watch(onChange) {
      push = onChange;
      let stopped = false, timer = 0;
      const round = async () => { try { await load(); } catch { /* next round */ } if (!stopped) timer = window.setTimeout(round, 3000); };
      void round();
      return () => { stopped = true; window.clearTimeout(timer); push = null; };
    },
    setLive: live => patch({ live }),
    setAuto: auto => patch({ auto }),
    async next() {
      const screen = await load();
      if (!screen?.scenes.length) return;
      const at = screen.scenes.findIndex(scene => scene.id === screen.live);
      await patch({ live: screen.scenes[(at + 1) % screen.scenes.length].id });
    },
    reorder: order => patch({ order }),
    async remove(scene) { push?.((await adminRequest<EventScreen>(screenApi.adminScene(id, scene.id), { method: "DELETE" })).data ?? null); },
    async add(input, files, onProgress) {
      const made = (await adminRequest<{ scene: string; uploads: { file: string; uploadUrl: string; token: string }[] }>(screenApi.adminScenes(id), { method: "POST", body: JSON.stringify(input) })).data!;
      if (made.uploads.length) {
        const total = files.reduce((sum, file) => sum + file.size, 0) || 1;
        let done = 0;
        for (const [index, upload] of made.uploads.entries()) {
          const file = files[index];
          await putFile(upload.uploadUrl, file, share => onProgress((done + share * file.size) / total));
          done += file.size;
        }
        await adminRequest(screenApi.adminScene(id, made.scene), { method: "PUT", body: JSON.stringify({ files: made.uploads.map(upload => ({ file: upload.file, token: upload.token })) }) });
      }
      await load();
    },
    async advance() { /* the panel never moves the screen by itself */ },
    async fileUrl(ref) { return ref; },
  };
}

/** The screen at /screen/<alamat>: reads every 2 s; moves on itself only in auto mode or after a video that plays once. */
export function publicScreenSource(slug: string): ScreenSource {
  const nothing = async () => undefined;
  return {
    watch(onChange) {
      let stopped = false, timer = 0;
      const round = async () => {
        try { const response = await fetch(screenApi.feed(slug), { cache: "no-store" }); if (response.ok) onChange(((await response.json()) as { data: ScreenView }).data); }
        catch { /* keep showing what is there */ }
        if (!stopped) timer = window.setTimeout(round, 2000);
      };
      void round();
      return () => { stopped = true; window.clearTimeout(timer); };
    },
    setLive: nothing, setAuto: nothing, next: nothing, reorder: nothing, remove: nothing, add: nothing,
    async advance(from) { await fetch(screenApi.next(slug), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from }) }).catch(() => undefined); },
    async fileUrl(ref) { return ref; },
  };
}

/** The prototype: everything in this browser. */
export function demoScreenSource(): ScreenSource {
  const save = (change: Partial<ReturnType<typeof readScreen>>) => writeScreen({ ...readScreen(), ...change });
  return {
    watch(onChange) {
      return watchScreen(state => onChange({
        title: "Layar acara (prototipe)", live: state.live, auto: state.auto, changedAt: String(state.changedAt),
        scenes: state.scenes.map(scene => ({ ...scene, loop: !!scene.loop, files: scene.kind === "video" || scene.kind === "image" ? scene.source.split(",").filter(Boolean) : [] })),
      }));
    },
    async setLive(live) { save({ live }); },
    async setAuto(auto) { save({ auto }); },
    async next() { const state = readScreen(); if (!state.scenes.length) return; const at = state.scenes.findIndex(scene => scene.id === state.live); save({ live: state.scenes[(at + 1) % state.scenes.length].id }); },
    async reorder(order) { const state = readScreen(); save({ scenes: order.map(id => state.scenes.find(scene => scene.id === id)!).filter(Boolean) }); },
    async remove(scene) { const state = readScreen(); scene.files.forEach(file => void removeFile(file)); save({ scenes: state.scenes.filter(item => item.id !== scene.id), live: state.live === scene.id ? null : state.live }); },
    async add(input, files) {
      const source = files.length ? (await Promise.all(files.map(saveFile))).join(",") : input.source;
      const state = readScreen();
      save({ scenes: [...state.scenes, { id: newId(), kind: input.kind, title: input.title, caption: input.caption, source, seconds: input.seconds, loop: input.loop }] });
    },
    async advance(from) { const state = readScreen(); if (state.live !== from || !state.scenes.length) return; const at = state.scenes.findIndex(scene => scene.id === from); save({ live: state.scenes[(at + 1) % state.scenes.length].id }); },
    async fileUrl(ref) { return storedUrl(ref); },
  };
}
