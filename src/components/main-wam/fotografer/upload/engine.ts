import { PORTAL_PARALLEL } from "@/lib/main-wam/fotografer/limits";
import type { UploadConfirm, UploadStart } from "@/lib/main-wam/fotografer/schema";
import type { Ledger } from "./ledger";

/*
 * The portal's uploader (keputusan 43): many photos, three at a time, each in the three steps that are safe to repeat
 * (resize in the browser → start: three signed addresses → three PUTs straight to storage → confirm). One decode at a time
 * (memory on a phone), a file sent before is passed over (the ledger, then the server's own memory), a failure is tried again
 * twice by itself and then waits for "Coba lagi". It knows nothing of the page or the network: the page gives it `deps`, so
 * the tests run it with fakes. Resuming after a reload = picking the same photos again: what was sent is skipped.
 */

export type UploadState = "menunggu" | "disiapkan" | "mengirim" | "selesai" | "dilewati" | "gagal";

export type UploadItem = {
  /** The file's client id (client-id.ts). */
  id: string;
  name: string;
  size: number;
  albumKey: string;
  state: UploadState;
  /** 0 to 1, over resizing, the three uploads and the confirmation. */
  progress: number;
  /** Plain words for a failed item (shown to the photographer). */
  error: string | null;
  /** A small picture of it, from the copy made in the browser (an object URL), while it is on the list. */
  preview: string | null;
};

/** What the browser made of one file. */
export type Prepared = { besar: Blob; sedang: Blob; kecil: Blob; width: number; height: number; takenAt: string };

export type Answer<T> = { status: number; data: T | null; message: string };
export type StartAnswer = { kind: "unggah"; id: string; token: string; uploads: { besar: string; sedang: string; kecil: string } } | { kind: "selesai"; id: string };

export type EngineDeps = {
  prepare: (file: File) => Promise<Prepared>;
  start: (input: UploadStart) => Promise<Answer<StartAnswer>>;
  confirm: (input: UploadConfirm) => Promise<Answer<{ id: string }>>;
  /** One PUT to a signed address; onProgress(0..1); resolves with the HTTP status (0 = no connection). */
  put: (url: string, body: Blob, onProgress: (done: number) => void) => Promise<number>;
  clientId: (file: File) => Promise<string>;
  ledger: Ledger;
  sleep?: (ms: number) => Promise<void>;
  /** Object URLs for the small picture (the page's URL.createObjectURL); absent in tests. */
  preview?: { create: (blob: Blob) => string; revoke: (url: string) => void };
  parallel?: number;
  /** Messages in the photographer's language (the page's t). */
  say: (key: "cannotOpen" | "noSignal" | "refused" | "tooOften" | "invalidLink" | "tooBig") => string;
};

export type EngineSnapshot = {
  items: UploadItem[];
  /** Counts by state, and how many are still to go (menunggu, disiapkan, mengirim). */
  counts: Record<UploadState, number>;
  active: number;
  /** The link stopped working (404): nothing more is sent. */
  invalid: boolean;
};

type Listener = () => void;
type Work = { file: File; tries: number };

const RETRIES = 2;
const BACKOFF = [1500, 4000];
const TOO_OFTEN_WAIT = 30_000;
const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const emptyCounts = (): Record<UploadState, number> => ({ menunggu: 0, disiapkan: 0, mengirim: 0, selesai: 0, dilewati: 0, gagal: 0 });

export class PortalUploader {
  private items: UploadItem[] = [];
  private work = new Map<string, Work>();
  private listeners = new Set<Listener>();
  private cached: EngineSnapshot | null = null;
  private running = 0;
  private invalid = false;
  private chain: Promise<unknown> = Promise.resolve();
  private done = new Set<(id: string) => void>();
  private sleep: (ms: number) => Promise<void>;
  private parallel: number;

  constructor(private deps: EngineDeps) {
    this.sleep = deps.sleep ?? defaultSleep;
    this.parallel = deps.parallel ?? PORTAL_PARALLEL;
  }

  subscribe = (listener: Listener): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  /** Called with a photo's id each time one is kept (the page refreshes its own grid). */
  onKept(listener: (id: string) => void): () => void { this.done.add(listener); return () => { this.done.delete(listener); }; }

  snapshot = (): EngineSnapshot => {
    if (!this.cached) {
      const counts = emptyCounts();
      for (const item of this.items) counts[item.state]++;
      this.cached = { items: this.items, counts, active: counts.menunggu + counts.disiapkan + counts.mengirim, invalid: this.invalid };
    }
    return this.cached;
  };

  private change(items?: UploadItem[]) {
    if (items) this.items = items;
    this.cached = null;
    this.listeners.forEach(listener => listener());
  }

  /** Adds files to an album: each becomes an item; one sent before (the ledger) is "dilewati", one already on the list is ignored. No more than `max` wait or go at once: the new ones over it stay out (`left`). */
  async add(files: readonly File[], albumKey: string, max = Infinity): Promise<{ added: number; skipped: number; duplicates: number; left: number }> {
    const fresh: UploadItem[] = [];
    let skipped = 0, duplicates = 0, left = 0;
    let room = max - this.snapshot().active;
    const known = new Set(this.items.map(item => item.id));
    for (const file of files) {
      const id = await this.deps.clientId(file);
      if (known.has(id)) { duplicates++; continue; }
      const sentBefore = this.deps.ledger.has(id);
      if (!sentBefore && room <= 0) { left++; continue; }
      known.add(id);
      if (sentBefore) skipped++; else room--;
      fresh.push({ id, name: file.name, size: file.size, albumKey, state: sentBefore ? "dilewati" : "menunggu", progress: sentBefore ? 1 : 0, error: null, preview: null });
      if (!sentBefore) this.work.set(id, { file, tries: 0 });
    }
    if (fresh.length) this.change([...this.items, ...fresh]);
    this.pump();
    return { added: fresh.length - skipped, skipped, duplicates, left };
  }

  /** "Coba lagi" for one, or for every failed item. */
  retry(id?: string): void {
    let any = false;
    this.change(this.items.map(item => {
      if (item.state !== "gagal" || (id && item.id !== id) || !this.work.has(item.id)) return item;
      any = true;
      this.work.get(item.id)!.tries = 0;
      return { ...item, state: "menunggu" as const, progress: 0, error: null };
    }));
    if (any) { this.invalid = false; this.pump(); }
  }

  /** Takes an item off the list (one that is not being sent). */
  remove(id: string): void {
    const gone = this.items.filter(item => item.id === id && (item.state === "menunggu" || item.state === "gagal" || item.state === "selesai" || item.state === "dilewati"));
    if (!gone.length) return;
    for (const item of gone) { this.release(item); this.work.delete(item.id); }
    this.change(this.items.filter(item => !gone.includes(item)));
  }

  /** Clears what is finished or passed over from the list. */
  clearFinished(): void {
    const gone = this.items.filter(item => item.state === "selesai" || item.state === "dilewati");
    if (!gone.length) return;
    for (const item of gone) this.release(item);
    this.change(this.items.filter(item => !gone.includes(item)));
  }

  private release(item: UploadItem) {
    if (item.preview) this.deps.preview?.revoke(item.preview);
  }

  private pump() {
    if (this.invalid) return;
    while (this.running < this.parallel) {
      const next = this.items.find(item => item.state === "menunggu");
      if (!next) return;
      this.running++;
      this.patchOne(next, { state: "disiapkan", progress: 0.02, error: null });
      void this.run(next).finally(() => { this.running--; this.pump(); });
    }
  }

  /** One decode at a time: a camera's photo is large and a phone's memory is small. */
  private inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = this.chain.then(job, job);
    this.chain = run.catch(() => undefined);
    return run;
  }

  private fail(item: UploadItem, message: string) {
    this.patchOne(item, { state: "gagal", error: message });
  }

  private patchOne(item: Pick<UploadItem, "id">, patch: Partial<UploadItem>) {
    this.change(this.items.map(entry => (entry.id === item.id ? { ...entry, ...patch } : entry)));
  }

  private async run(item: UploadItem): Promise<void> {
    const work = this.work.get(item.id);
    if (!work) return;
    const { say } = this.deps;
    try {
      this.patchOne(item, { state: "disiapkan", progress: 0.02 });
      let prepared: Prepared;
      try { prepared = await this.inTurn(() => this.deps.prepare(work.file)); }
      catch (error) { return this.fail(item, error instanceof Error && error.message ? error.message : say("cannotOpen")); }
      if (!this.items.some(entry => entry.id === item.id)) return; // taken off the list meanwhile
      const preview = this.deps.preview?.create(prepared.kecil) ?? null;
      this.patchOne(item, { progress: 0.25, preview });

      const agreed: UploadStart = {
        clientId: item.id, albumKey: item.albumKey, takenAt: prepared.takenAt, width: prepared.width, height: prepared.height,
        size: prepared.besar.size, midSize: prepared.sedang.size, thumbSize: prepared.kecil.size,
      };
      for (;;) {
        const outcome = await this.attempt(item, agreed, prepared);
        if (outcome === "ok") return this.finish(item);
        if (outcome === "invalid") { this.invalid = true; this.fail(item, say("invalidLink")); return; }
        if (outcome.retry && work.tries < RETRIES) { await this.sleep(outcome.wait ?? BACKOFF[work.tries] ?? BACKOFF.at(-1)!); work.tries++; this.patchOne(item, { state: "disiapkan", progress: 0.25 }); continue; }
        return this.fail(item, outcome.message);
      }
    } catch (error) {
      this.fail(item, error instanceof Error && error.message ? error.message : say("cannotOpen"));
    }
  }

  private finish(item: UploadItem) {
    this.deps.ledger.add(item.id);
    this.patchOne(item, { state: "selesai", progress: 1, error: null });
    const found = this.items.find(entry => entry.id === item.id);
    if (found?.preview) { this.deps.preview?.revoke(found.preview); this.patchOne(item, { preview: null }); }
    this.work.delete(item.id);
    this.done.forEach(listener => listener(item.id));
  }

  /** The three steps once. "ok", "invalid" (the link stopped), or a failure that may be tried again. */
  private async attempt(item: UploadItem, agreed: UploadStart, prepared: Prepared): Promise<"ok" | "invalid" | { retry: boolean; message: string; wait?: number }> {
    const { say } = this.deps;
    const refused = (status: number, message: string): { retry: boolean; message: string; wait?: number } =>
      status === 0 || status >= 500 ? { retry: true, message: status === 0 ? say("noSignal") : message || say("refused") }
        : status === 429 ? { retry: true, message: message || say("tooOften"), wait: TOO_OFTEN_WAIT }
          : { retry: false, message: message || say("refused") };
    const start = await this.deps.start(agreed);
    if (start.status === 404) return "invalid";
    if (!start.data) return refused(start.status, start.message);
    if (start.data.kind === "selesai") return "ok";
    const { uploads, token } = start.data;
    this.patchOne(item, { state: "mengirim", progress: 0.3 });
    const bodies: [string, Blob][] = [[uploads.besar, prepared.besar], [uploads.sedang, prepared.sedang], [uploads.kecil, prepared.kecil]];
    const total = bodies.reduce((sum, [, blob]) => sum + blob.size, 0) || 1;
    const sent = [0, 0, 0];
    const statuses = await Promise.all(bodies.map(([url, blob], index) => this.deps.put(url, blob, done => {
      sent[index] = done * blob.size;
      this.patchOne(item, { progress: 0.3 + 0.65 * (sent.reduce((sum, value) => sum + value, 0) / total) });
    })));
    const bad = statuses.find(status => status < 200 || status >= 300);
    if (bad !== undefined) return { retry: true, message: bad === 0 ? say("noSignal") : say("refused") };
    this.patchOne(item, { progress: 0.96 });
    const confirm = await this.deps.confirm({ ...agreed, token });
    if (confirm.status === 404) return "invalid";
    if (!confirm.data) return refused(confirm.status, confirm.message);
    return "ok";
  }
}
