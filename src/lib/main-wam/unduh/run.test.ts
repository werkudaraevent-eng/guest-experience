import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import type { DownloadItem } from "./parts";
import { DownloadFailure, DownloadRun, type PickedFile, type RunDeps, type SaveMode } from "./run";

/*
 * The download of many photos as ZIP parts, driven with fake fetches: how it splits, how many fetches run at once, the order and names inside
 * the ZIPs, what a failure and a retry redo, what a cancel frees, and the three ways a part is saved.
 */

const item = (n: number, over: Partial<DownloadItem> = {}): DownloadItem => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  takenAt: new Date(Date.UTC(2027, 0, 5, 1, 0, 0) + n * 1000).toISOString(),
  url: `/photo/${n}`, bytes: null, kind: "momen", ...over,
});
const items = (count: number) => Array.from({ length: count }, (_, index) => item(index));
const bytesOf = (url: string) => new TextEncoder().encode(`photo ${url}`);
const idle = () => Promise.resolve();

type Saved = { name: string; blob: Blob };
function setup(over: Partial<RunDeps> = {}) {
  const saved: Saved[] = [];
  const fetched: string[] = [];
  let open = 0, most = 0;
  const deps: RunDeps = {
    fetchBytes: async (found, signal) => {
      fetched.push(found.url);
      open++; most = Math.max(most, open);
      try { await new Promise(resolve => setTimeout(resolve, 2)); signal.throwIfAborted(); return bytesOf(found.url); } finally { open--; }
    },
    download: (blob, name) => { saved.push({ name, blob }); },
    pause: idle, online: () => true, stamp: bytes => bytes,
    ...over,
  };
  return { saved, fetched, deps, concurrency: () => most };
}
const run = (list: DownloadItem[], deps: RunDeps, mode: SaveMode = "auto", label = "Fotoku") => new DownloadRun({ label, items: list, mode: () => mode }, deps);
const unzip = async (blob: Blob) => unzipSync(new Uint8Array(await blob.arrayBuffer()));

describe("a download in parts", () => {
  it("splits 247 photos into 7 ZIPs named bagian-N-dari-7, saved one after the other", async () => {
    const { saved, deps } = setup();
    const job = run(items(247), deps);
    expect(job.getState().parts).toHaveLength(7);
    expect(job.getState().parts.map(part => part.photos)).toEqual([40, 40, 40, 40, 40, 40, 7]);
    await job.start();
    expect(saved.map(file => file.name)).toEqual([1, 2, 3, 4, 5, 6, 7].map(n => `WAM-2026_Fotoku_bagian-${n}-dari-7.zip`));
    expect(job.getState().phase).toBe("selesai");
    expect(job.getState().parts.every(part => part.status === "tersimpan" && part.done === part.photos)).toBe(true);
  });

  it("puts one flat folder of date-named photos in each ZIP, the numbers running on from part to part", async () => {
    const { saved, deps } = setup();
    await run(items(45), deps).start();
    const first = await unzip(saved[0].blob);
    const second = await unzip(saved[1].blob);
    expect(Object.keys(first)).toHaveLength(40);
    expect(Object.keys(second)).toHaveLength(5);
    expect(Object.keys(first)[0]).toBe("wam-2026_20270105-080000_001.jpg");
    expect(Object.keys(first).at(-1)).toBe("wam-2026_20270105-080039_040.jpg");
    expect(Object.keys(second)[0]).toBe("wam-2026_20270105-080040_041.jpg");
    expect([...Object.keys(first), ...Object.keys(second)].every(name => !name.includes("/"))).toBe(true);
    // Sorted by name = sorted by time, across the parts.
    const all = [...Object.keys(first), ...Object.keys(second)];
    expect([...all].sort()).toEqual(all);
    expect(new TextDecoder().decode(first["wam-2026_20270105-080002_003.jpg"])).toBe("photo /photo/2");
  });

  it("saves a single part under the plain name WAM-2026_<album>.zip", async () => {
    const { saved, deps } = setup();
    await run(items(3), deps, "auto", "Gala Dinner & Awarding").start();
    expect(saved.map(file => file.name)).toEqual(["WAM-2026_Gala-Dinner-Awarding.zip"]);
  });

  it("takes the photos oldest first however they were listed", async () => {
    const { saved, deps } = setup();
    const newestFirst = items(5).reverse();
    await run(newestFirst, deps).start();
    expect(Object.keys(await unzip(saved[0].blob))).toEqual([0, 1, 2, 3, 4].map(n => `wam-2026_20270105-08000${n}_00${n + 1}.jpg`));
  });

  it("never fetches more than three photos at once, and uses all three", async () => {
    const { deps, concurrency } = setup();
    await run(items(30), deps).start();
    expect(concurrency()).toBe(3);
  });

  it("writes the capture time through the stamp for every photo before it goes into the ZIP", async () => {
    const stamp = vi.fn((bytes: Uint8Array, takenAt: string) => new Uint8Array([...bytes, ...new TextEncoder().encode(`|${takenAt.slice(11, 19)}`)]));
    const { saved, deps } = setup({ stamp });
    await run(items(2), deps).start();
    expect(stamp).toHaveBeenCalledTimes(2);
    expect(new TextDecoder().decode((await unzip(saved[0].blob))["wam-2026_20270105-080001_002.jpg"])).toBe("photo /photo/1|01:00:01");
  });

  it("skips a photo that is gone (hidden or deleted meanwhile) and says so, the rest still saved", async () => {
    const { saved, deps } = setup({ fetchBytes: async found => { if (found.url === "/photo/3") throw new DownloadFailure("gone"); return bytesOf(found.url); } });
    const job = run(items(6), deps);
    await job.start();
    const files = await unzip(saved[0].blob);
    expect(Object.keys(files)).toHaveLength(5);
    expect(job.getState().skipped).toBe(1);
    expect(job.getState().parts[0]).toMatchObject({ skipped: 1, done: 6, status: "tersimpan" });
    expect(job.getState().phase).toBe("selesai");
  });

  it("saves nothing for a part whose photos are all gone", async () => {
    const { saved, deps } = setup({ fetchBytes: async () => { throw new DownloadFailure("gone"); } });
    const job = run(items(3), deps);
    await job.start();
    expect(saved).toEqual([]);
    expect(job.getState().phase).toBe("selesai");
    expect(job.getState().skipped).toBe(3);
  });
});

describe("when a part fails", () => {
  const flaky = (failing: Set<string>, kind: ConstructorParameters<typeof DownloadFailure>[0] = "server") => ({
    fetchBytes: async (found: DownloadItem) => { if (failing.has(found.url)) throw new DownloadFailure(kind); return bytesOf(found.url); },
  });

  it("tries a photo three times, then stops on that part, with the parts before it saved", async () => {
    const attempts: string[] = [];
    const { saved, deps } = setup({ fetchBytes: async found => { attempts.push(found.url); if (found.url === "/photo/50") throw new DownloadFailure("server"); return bytesOf(found.url); } });
    const job = run(items(100), deps);
    await job.start();
    expect(attempts.filter(url => url === "/photo/50")).toHaveLength(3);
    expect(job.getState().phase).toBe("jeda");
    expect(job.getState().parts.map(part => part.status)).toEqual(["tersimpan", "gagal", "menunggu"]);
    expect(job.getState().parts[1].error).toBe("server");
    expect(saved).toHaveLength(1);
  });

  it("redoes only the failed part on retry, then goes on with the rest", async () => {
    const failing = new Set(["/photo/50"]);
    const { saved, fetched, deps } = setup(flaky(failing));
    const job = run(items(100), deps);
    await job.start();
    const before = fetched.filter(url => Number(url.split("/").pop()) < 40).length;
    failing.clear();
    await job.retry();
    expect(job.getState().phase).toBe("selesai");
    expect(saved.map(file => file.name)).toEqual([1, 2, 3].map(n => `WAM-2026_Fotoku_bagian-${n}-dari-3.zip`));
    // Part 1 was never fetched again.
    expect(fetched.filter(url => Number(url.split("/").pop()) < 40)).toHaveLength(before);
  });

  it("calls the failure by what a person can do: offline, signed out, busy, other", async () => {
    const kinds: Record<string, DownloadFailure | TypeError | Error> = { offline: new TypeError("Failed to fetch"), login: new DownloadFailure("login"), server: new DownloadFailure("server", "503"), lain: new Error("boom") };
    for (const [expected, error] of Object.entries(kinds)) {
      const { deps } = setup({ fetchBytes: async () => { throw error; }, rules: { attempts: 1 } });
      const job = run(items(2), deps);
      await job.start();
      expect(job.getState().parts[0].error, expected).toBe(expected);
    }
  });

  it("reads a lost connection as offline whatever was thrown", async () => {
    const { deps } = setup({ fetchBytes: async () => { throw new Error("x"); }, online: () => false, rules: { attempts: 1 } });
    const job = run(items(2), deps);
    await job.start();
    expect(job.getState().error).toBe("offline");
  });

  it("does not try again when the session ended (login)", async () => {
    const attempts: string[] = [];
    const { deps } = setup({ fetchBytes: async found => { attempts.push(found.url); throw new DownloadFailure("login"); } });
    await run(items(1), deps).start();
    expect(attempts).toHaveLength(1);
  });
});

describe("cancel", () => {
  it("aborts every fetch under way, saves nothing more, and says batal", async () => {
    const signals: AbortSignal[] = [];
    const { saved, deps } = setup({ fetchBytes: (found, signal) => { signals.push(signal); return new Promise((_resolve, reject) => { signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))); void found; }); } });
    const job = run(items(10), deps);
    const finished = job.start();
    await vi.waitFor(() => expect(signals.length).toBe(3)); // the first ZIP loads its library first: wait for the three fetches, not a fixed time
    job.cancel();
    await finished;
    expect(signals.every(signal => signal.aborted)).toBe(true);
    expect(job.getState().phase).toBe("batal");
    expect(saved).toEqual([]);
    expect(signals.length).toBe(3); // nothing new was started after the cancel
  });

  it("keeps the parts that were saved before it", async () => {
    const { saved, deps } = setup();
    const job = run(items(100), deps);
    const finished = job.start();
    await vi.waitFor(() => expect(saved.length).toBeGreaterThanOrEqual(1));
    job.cancel();
    await finished;
    expect(saved.length).toBeLessThan(3);
    expect(job.getState().phase).toBe("batal");
  });

  it("releases the wake lock when it ends, however it ends", async () => {
    const wake = { acquire: vi.fn(async () => undefined), release: vi.fn() };
    const { deps } = setup({ wake });
    await run(items(2), deps).start();
    expect(wake.acquire).toHaveBeenCalledTimes(1);
    expect(wake.release).toHaveBeenCalled();
    const second = { acquire: vi.fn(async () => undefined), release: vi.fn() };
    const job = run(items(50), setup({ wake: second, fetchBytes: () => new Promise(() => undefined) }).deps);
    void job.start();
    job.cancel();
    expect(second.release).toHaveBeenCalled();
  });
});

describe("a list that is read first (select all)", () => {
  it("plans after the list comes, and stays in the planning phase until then", async () => {
    const { saved, deps } = setup();
    let release: (value: { items: DownloadItem[] }) => void = () => undefined;
    const job = new DownloadRun({ label: "Fotoku", load: () => new Promise(resolve => { release = resolve; }), mode: () => "auto" }, deps);
    const finished = job.start();
    expect(job.getState().phase).toBe("rencana");
    expect(job.getState().parts).toEqual([]);
    release({ items: items(85) });
    await finished;
    expect(job.getState().parts).toHaveLength(3);
    expect(saved).toHaveLength(3);
  });

  it("is gagal when the list cannot be read, or has nothing", async () => {
    const { deps } = setup();
    const failing = new DownloadRun({ label: "x", load: async () => { throw new DownloadFailure("offline"); }, mode: () => "auto" }, deps);
    await failing.start();
    expect(failing.getState()).toMatchObject({ phase: "gagal", error: "offline" });
    const empty = new DownloadRun({ label: "x", load: async () => ({ items: [] }), mode: () => "auto" }, deps);
    await empty.start();
    expect(empty.getState()).toMatchObject({ phase: "gagal", error: null, photos: 0 });
  });

  it("remembers that the list was cut at the cap", async () => {
    const { deps } = setup();
    const job = new DownloadRun({ label: "x", load: async () => ({ items: items(3), truncated: true }), mode: () => "auto" }, deps);
    await job.start();
    expect(job.getState().truncated).toBe(true);
  });
});

describe("mode ketuk (iPhone and iPad: a tap per file)", () => {
  it("holds each finished part for the tap, shares it, then waits for Lanjut before it fetches the next", async () => {
    const shared: File[] = [];
    const { saved, fetched, deps } = setup({ share: async file => { shared.push(file); return "dibagikan"; } });
    const job = run(items(85), deps, "ketuk");
    const finished = job.start();
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("simpan"));
    expect(job.getState().parts.map(part => part.status)).toEqual(["siap", "menunggu", "menunggu"]);
    expect(saved).toEqual([]);
    expect(fetched).toHaveLength(40);
    await job.saveHeld();
    expect(shared.map(file => file.name)).toEqual(["WAM-2026_Fotoku_bagian-1-dari-3.zip"]);
    expect(shared[0].type).toBe("application/zip");
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("lanjut"));
    expect(job.getState().parts[0].status).toBe("tersimpan");
    expect(fetched).toHaveLength(40); // nothing fetched while it waits for Lanjut
    job.continueNext();
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("simpan"));
    expect(job.getState().parts.map(part => part.status)).toEqual(["tersimpan", "siap", "menunggu"]);
    await job.saveHeld();
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("lanjut"));
    job.continueNext();
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("simpan"));
    await job.saveHeld();
    await finished;
    expect(job.getState().phase).toBe("selesai");
    expect(shared).toHaveLength(3);
  });

  it("calls share in the tap's own turn, with nothing awaited before it", () => {
    const seen: string[] = [];
    const { deps } = setup({ share: async () => { seen.push("share"); return "dibagikan"; } });
    const job = run(items(2), deps, "ketuk");
    void job.start();
    return vi.waitFor(() => expect(job.getState().awaiting).toBe("simpan")).then(() => {
      const before = seen.length;
      void job.saveHeld();
      expect(seen.length).toBe(before + 1); // already called when saveHeld returned its promise
    });
  });

  it("leaves a part waiting when the share sheet was closed, and downloads when sharing a file is not possible", async () => {
    let answer: "dibatalkan" | "boom" = "dibatalkan";
    const { saved, deps } = setup({ share: async () => { if (answer === "boom") throw new Error("no files"); return "dibatalkan"; } });
    const job = run(items(2), deps, "ketuk");
    void job.start();
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("simpan"));
    await job.saveHeld();
    expect(job.getState().awaiting).toBe("simpan");
    expect(job.getState().parts[0].status).toBe("siap");
    answer = "boom";
    await job.saveHeld();
    expect(saved.map(file => file.name)).toEqual(["WAM-2026_Fotoku.zip"]);
    await vi.waitFor(() => expect(job.getState().phase).toBe("selesai"));
  });

  it("lets go of the held part when cancelled", async () => {
    const { saved, deps } = setup({ share: async () => "dibagikan" });
    const job = run(items(85), deps, "ketuk");
    const finished = job.start();
    await vi.waitFor(() => expect(job.getState().awaiting).toBe("simpan"));
    job.cancel();
    await finished;
    expect(job.getState()).toMatchObject({ phase: "batal", awaiting: null });
    await job.saveHeld();
    expect(saved).toEqual([]);
  });
});

describe("mode pilih (desktop Chrome and Edge: a chosen file, streamed)", () => {
  function target() {
    const chunks: Uint8Array[] = [];
    const file: PickedFile = { write: async chunk => { chunks.push(chunk); }, close: vi.fn(async () => undefined), abort: vi.fn(async () => undefined) };
    return { chunks, file };
  }

  it("asks for the file in the very turn of the tap, before anything is fetched, then streams the ZIP into it", async () => {
    const { chunks, file } = target();
    const order: string[] = [];
    const pick = vi.fn(async (name: string) => { order.push(`pick ${name}`); return file; });
    const { saved, deps } = setup({ pick, fetchBytes: async found => { order.push("fetch"); return bytesOf(found.url); } });
    const job = run(items(3), deps, "pilih");
    const finished = job.start();
    expect(pick).toHaveBeenCalledTimes(1); // already, before any await
    await finished;
    expect(order[0]).toBe("pick WAM-2026_Fotoku.zip");
    expect(saved).toEqual([]); // nothing went through the anchor download
    expect(file.close).toHaveBeenCalled();
    const files = unzipSync(new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer()));
    expect(Object.keys(files)).toHaveLength(3);
    expect(job.getState().phase).toBe("selesai");
  });

  it("is a calm cancel, not a failure, when the person closes the dialog", async () => {
    const { deps } = setup({ pick: async () => null });
    const job = run(items(3), deps, "pilih");
    await job.start();
    expect(job.getState()).toMatchObject({ phase: "batal", error: null });
  });

  it("downloads the plain way when no dialog could open", async () => {
    const { saved, deps } = setup({ pick: async () => { throw new Error("SecurityError"); } });
    const job = run(items(3), deps, "pilih");
    await job.start();
    expect(saved).toHaveLength(1);
    expect(job.getState().phase).toBe("selesai");
  });

  it("aborts the file when a photo fails, so no half archive is left", async () => {
    const { file } = target();
    const { deps } = setup({ pick: async () => file, fetchBytes: async () => { throw new DownloadFailure("server"); } });
    const job = run(items(2), deps, "pilih");
    await job.start();
    expect(file.abort).toHaveBeenCalled();
    expect(file.close).not.toHaveBeenCalled();
    expect(job.getState().phase).toBe("jeda");
  });

  it("is not used for a list read after the tap (the tap is gone), nor for several parts", async () => {
    const pick = vi.fn(async () => target().file);
    const { saved, deps } = setup({ pick });
    const loaded = new DownloadRun({ label: "x", load: async () => ({ items: items(3) }), mode: (_parts, fresh) => (fresh ? "pilih" : "auto") }, deps);
    await loaded.start();
    expect(pick).not.toHaveBeenCalled();
    expect(saved).toHaveLength(1);
    const many = run(items(85), deps, "pilih");
    void many.start();
    expect(pick).not.toHaveBeenCalled();
    many.cancel();
  });
});
