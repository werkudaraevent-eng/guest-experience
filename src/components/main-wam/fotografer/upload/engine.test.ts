import { describe, expect, it, vi } from "vitest";
import { PortalUploader, type Answer, type EngineDeps, type Prepared, type StartAnswer } from "./engine";

/*
 * The portal's uploader without a browser: three at a time, one resize at a time, a file sent before is passed over, a failure is
 * tried again twice by itself and then waits, a link that stopped working stops everything, a repeat is kept once.
 */

const say: EngineDeps["say"] = key => `say:${key}`;
const file = (name: string, size = 100, lastModified = 1) => ({ name, size, lastModified }) as File;
const prepared = (size = 1000): Prepared => ({ besar: new Blob([new Uint8Array(size)]), sedang: new Blob([new Uint8Array(100)]), kecil: new Blob([new Uint8Array(10)]), width: 2560, height: 1707, takenAt: "2027-01-05T09:00:00+07:00" });
const ok = <T>(data: T): Answer<T> => ({ status: 200, data, message: "" });
const fail = (status: number, message = ""): Answer<never> => ({ status, data: null, message });
const startOk = (input: { clientId: string }): Answer<StartAnswer> => ok({ kind: "unggah", id: input.clientId, token: "1.x", uploads: { besar: "u:besar", sedang: "u:sedang", kecil: "u:kecil" } });

/** A gate a test opens by hand, to hold work in the middle. */
function gate() { let open!: () => void; const wait = new Promise<void>(resolve => { open = resolve; }); return { wait, open }; }
const settle = async (uploader: PortalUploader, until = () => uploader.snapshot().active === 0) => { for (let turn = 0; turn < 500 && !until(); turn++) await new Promise(resolve => setTimeout(resolve, 0)); };

function make(over: Partial<EngineDeps> = {}) {
  const seen = new Set<string>();
  const log: string[] = [];
  const deps: EngineDeps = {
    prepare: vi.fn(async () => prepared()), start: vi.fn(async input => startOk(input)), confirm: vi.fn(async input => ok({ id: input.clientId })),
    put: vi.fn(async (_url, _body, onProgress) => { onProgress(1); return 200; }), clientId: async f => `${f.name}-${f.size}-${f.lastModified}`.padEnd(32, "0").slice(0, 32).replace(/[^0-9a-z]/gi, "a"),
    ledger: { has: id => seen.has(id), add: id => { seen.add(id); log.push(`ledger:${id}`); }, size: () => seen.size }, say, sleep: async () => undefined, ...over,
  };
  return { uploader: new PortalUploader(deps), deps, seen, log };
}

describe("the uploader", () => {
  it("sends every photo through the three steps and calls it done", async () => {
    const { uploader, deps } = make();
    const kept: string[] = [];
    uploader.onKept(id => kept.push(id));
    const result = await uploader.add([file("a.jpg"), file("b.jpg")], "umum");
    expect(result).toEqual({ added: 2, skipped: 0, duplicates: 0, left: 0 });
    await settle(uploader);
    const snapshot = uploader.snapshot();
    expect(snapshot.counts.selesai).toBe(2);
    expect(deps.put).toHaveBeenCalledTimes(6);
    expect(deps.confirm).toHaveBeenCalledTimes(2);
    expect(kept).toHaveLength(2);
    expect(snapshot.items.every(item => item.progress === 1 && item.error === null)).toBe(true);
  });

  it("runs three at a time and no more", async () => {
    const hold = gate();
    let running = 0, peak = 0;
    const { uploader } = make({ start: async input => { running++; peak = Math.max(peak, running); await hold.wait; running--; return startOk(input); } });
    await uploader.add(Array.from({ length: 8 }, (_, index) => file(`p${index}.jpg`, 100 + index)), "umum");
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(peak).toBe(3);
    expect(uploader.snapshot().active).toBe(8);
    hold.open();
    await settle(uploader);
    expect(uploader.snapshot().counts.selesai).toBe(8);
    expect(peak).toBe(3);
  });

  it("resizes one photo at a time (a camera's file is large and a phone's memory small)", async () => {
    let inside = 0, peak = 0;
    const { uploader } = make({ prepare: async () => { inside++; peak = Math.max(peak, inside); await new Promise(resolve => setTimeout(resolve, 5)); inside--; return prepared(); } });
    await uploader.add(Array.from({ length: 6 }, (_, index) => file(`p${index}.jpg`, 200 + index)), "umum");
    await settle(uploader);
    expect(peak).toBe(1);
    expect(uploader.snapshot().counts.selesai).toBe(6);
  });

  it("takes no more than the limit at once; picking them all again when it is done sends the rest", async () => {
    const { uploader, deps } = make();
    const all = Array.from({ length: 5 }, (_, index) => file(`p${index}.jpg`, 300 + index));
    expect(await uploader.add(all, "umum", 3)).toEqual({ added: 3, skipped: 0, duplicates: 0, left: 2 });
    await settle(uploader);
    expect(await uploader.add(all, "umum", 3)).toEqual({ added: 2, skipped: 0, duplicates: 3, left: 0 });
    await settle(uploader);
    expect(uploader.snapshot().counts.selesai).toBe(5);
    expect(deps.start).toHaveBeenCalledTimes(5);
  });

  it("counts what is still waiting against the limit, and never a photo sent before", async () => {
    const hold = gate();
    const { uploader, seen } = make({ start: async input => { await hold.wait; return startOk(input); } });
    await uploader.add([file("a.jpg"), file("b.jpg")], "umum", 2);
    seen.add("sent.jpg-100-1".padEnd(32, "0").slice(0, 32).replace(/[^0-9a-z]/gi, "a"));
    expect(await uploader.add([file("sent.jpg"), file("c.jpg")], "umum", 2)).toEqual({ added: 0, skipped: 1, duplicates: 0, left: 1 });
    hold.open();
    await settle(uploader);
  });

  it("passes over a file this browser already sent, and the same file picked twice, without any request", async () => {
    const { uploader, deps, seen } = make();
    const again = file("again.jpg");
    seen.add("again.jpg-100-1".padEnd(32, "0").slice(0, 32).replace(/[^0-9a-z]/gi, "a"));
    const result = await uploader.add([again, file("new.jpg"), file("new.jpg")], "umum");
    expect(result).toEqual({ added: 1, skipped: 1, duplicates: 1, left: 0 });
    await settle(uploader);
    expect(uploader.snapshot().counts).toMatchObject({ dilewati: 1, selesai: 1 });
    expect(deps.prepare).toHaveBeenCalledTimes(1);
    expect(deps.start).toHaveBeenCalledTimes(1);
  });

  it("treats the server's own memory of a photo as done (a repeat after a lost answer)", async () => {
    const { uploader, deps } = make({ start: async input => ok({ kind: "selesai", id: input.clientId }) });
    await uploader.add([file("a.jpg")], "umum");
    await settle(uploader);
    expect(uploader.snapshot().counts.selesai).toBe(1);
    expect(deps.put).not.toHaveBeenCalled();
    expect(deps.confirm).not.toHaveBeenCalled();
  });

  it("tries a failure again by itself twice, then leaves it for a tap", async () => {
    let tries = 0;
    const { uploader } = make({ start: async () => { tries++; return fail(503, "Penyimpanan sibuk."); } });
    await uploader.add([file("a.jpg")], "umum");
    await settle(uploader);
    expect(tries).toBe(3);
    const [item] = uploader.snapshot().items;
    expect(item.state).toBe("gagal");
    expect(item.error).toBe("Penyimpanan sibuk.");
  });

  it("recovers when a retry works, and says 'no signal' in the photographer's words", async () => {
    let calls = 0;
    const { uploader } = make({ start: async input => (++calls < 2 ? fail(0) : startOk(input)) });
    await uploader.add([file("a.jpg")], "umum");
    await settle(uploader);
    expect(uploader.snapshot().counts.selesai).toBe(1);
    const lost = make({ start: async () => fail(0) });
    await lost.uploader.add([file("b.jpg")], "umum");
    await settle(lost.uploader);
    expect(lost.uploader.snapshot().items[0].error).toBe("say:noSignal");
  });

  it("does not retry what the server refused for good (a 422), and 'Coba lagi' tries it afresh", async () => {
    let tries = 0, accept = false;
    const { uploader } = make({ start: async input => { tries++; return accept ? startOk(input) : fail(422, "Foto terlalu besar."); } });
    await uploader.add([file("a.jpg")], "umum");
    await settle(uploader);
    expect(tries).toBe(1);
    expect(uploader.snapshot().items[0]).toMatchObject({ state: "gagal", error: "Foto terlalu besar." });
    accept = true;
    uploader.retry();
    await settle(uploader);
    expect(uploader.snapshot().counts).toMatchObject({ selesai: 1, gagal: 0 });
  });

  it("fails a photo that cannot be opened with the reason, and carries on with the others", async () => {
    const { uploader } = make({ prepare: async f => { if (f.name === "bad.heic") throw new Error("Foto ini belum bisa dibuka."); return prepared(); } });
    await uploader.add([file("bad.heic"), file("good.jpg")], "umum");
    await settle(uploader);
    expect(uploader.snapshot().counts).toMatchObject({ gagal: 1, selesai: 1 });
    expect(uploader.snapshot().items.find(item => item.name === "bad.heic")?.error).toBe("Foto ini belum bisa dibuka.");
  });

  it("fails a photo whose upload storage refused, and a missing answer on confirm", async () => {
    const refused = make({ put: async () => 403 });
    await refused.uploader.add([file("a.jpg")], "umum");
    await settle(refused.uploader);
    expect(refused.uploader.snapshot().items[0]).toMatchObject({ state: "gagal", error: "say:refused" });
    const noConfirm = make({ confirm: async () => fail(422, "Isi berkas bukan foto JPEG. Pilih fotonya lagi.") });
    await noConfirm.uploader.add([file("b.jpg")], "umum");
    await settle(noConfirm.uploader);
    expect(noConfirm.uploader.snapshot().items[0]).toMatchObject({ state: "gagal", error: "Isi berkas bukan foto JPEG. Pilih fotonya lagi." });
  });

  it("stops everything when the link stops working (404), and says so", async () => {
    let starts = 0;
    const { uploader } = make({ start: async () => { starts++; return fail(404, "Tautan tidak berlaku."); } });
    await uploader.add(Array.from({ length: 5 }, (_, index) => file(`p${index}.jpg`, 100 + index)), "umum");
    await new Promise(resolve => setTimeout(resolve, 30));
    const snapshot = uploader.snapshot();
    expect(snapshot.invalid).toBe(true);
    expect(snapshot.counts.gagal).toBeGreaterThanOrEqual(1);
    expect(starts).toBeLessThanOrEqual(3);
    expect(snapshot.counts.menunggu).toBeGreaterThanOrEqual(2);
  });

  it("waits and then retries a 'too often' answer without giving up", async () => {
    let calls = 0;
    const waits: number[] = [];
    const { uploader } = make({ start: async input => (++calls === 1 ? fail(429, "Terlalu banyak foto.") : startOk(input)), sleep: async ms => { waits.push(ms); } });
    await uploader.add([file("a.jpg")], "umum");
    await settle(uploader);
    expect(uploader.snapshot().counts.selesai).toBe(1);
    expect(waits[0]).toBeGreaterThanOrEqual(30_000);
  });

  it("reports progress from the first resize to the confirmation, never backwards", async () => {
    const seen: number[] = [];
    const { uploader } = make({ put: async (_url, _body, onProgress) => { onProgress(0.5); onProgress(1); return 200; } });
    uploader.subscribe(() => { const item = uploader.snapshot().items[0]; if (item) seen.push(item.progress); });
    await uploader.add([file("a.jpg")], "umum");
    await settle(uploader);
    expect(seen.at(-1)).toBe(1);
    for (let index = 1; index < seen.length; index++) expect(seen[index]).toBeGreaterThanOrEqual(seen[index - 1] - 1e-9);
  });

  it("takes a waiting or failed item off the list, clears the finished ones, and remembers what it sent", async () => {
    const hold = gate();
    const { uploader, log } = make({ start: async input => { await hold.wait; return startOk(input); } });
    await uploader.add(Array.from({ length: 5 }, (_, index) => file(`p${index}.jpg`, 100 + index)), "umum");
    await new Promise(resolve => setTimeout(resolve, 10));
    const waiting = uploader.snapshot().items.find(item => item.state === "menunggu")!;
    uploader.remove(waiting.id);
    expect(uploader.snapshot().items).toHaveLength(4);
    hold.open();
    await settle(uploader);
    expect(uploader.snapshot().counts.selesai).toBe(4);
    expect(log.filter(line => line.startsWith("ledger:"))).toHaveLength(4);
    uploader.clearFinished();
    expect(uploader.snapshot().items).toHaveLength(0);
  });

  it("never lets an item that is being sent be removed", async () => {
    const hold = gate();
    const { uploader } = make({ start: async input => { await hold.wait; return startOk(input); } });
    await uploader.add([file("a.jpg")], "umum");
    await new Promise(resolve => setTimeout(resolve, 10));
    const item = uploader.snapshot().items[0];
    uploader.remove(item.id);
    expect(uploader.snapshot().items).toHaveLength(1);
    hold.open();
    await settle(uploader);
  });

  it("resumes after a reload: a new uploader with the same memory skips what went, and sends only the rest", async () => {
    const memory = new Set<string>();
    const ledger = { has: (id: string) => memory.has(id), add: (id: string) => { memory.add(id); }, size: () => memory.size };
    const first = make({ ledger });
    await first.uploader.add([file("a.jpg"), file("b.jpg")], "umum");
    await settle(first.uploader);
    const second = make({ ledger });
    const result = await second.uploader.add([file("a.jpg"), file("b.jpg"), file("c.jpg")], "umum");
    expect(result).toEqual({ added: 1, skipped: 2, duplicates: 0, left: 0 });
    await settle(second.uploader);
    expect(second.deps.start).toHaveBeenCalledTimes(1);
  });

  it("asks the server to keep the photo in the album it was added to, with the capture time and the exact sizes", async () => {
    const { uploader, deps } = make();
    await uploader.add([file("a.jpg")], "hari:2027-01-05");
    await settle(uploader);
    expect(deps.start).toHaveBeenCalledWith(expect.objectContaining({ albumKey: "hari:2027-01-05", takenAt: "2027-01-05T09:00:00+07:00", size: 1000, midSize: 100, thumbSize: 10, width: 2560, height: 1707 }));
    expect(deps.confirm).toHaveBeenCalledWith(expect.objectContaining({ token: "1.x", albumKey: "hari:2027-01-05" }));
  });
});
