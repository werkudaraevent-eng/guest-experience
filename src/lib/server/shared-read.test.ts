import { afterEach, describe, expect, it, vi } from "vitest";
import { sharedRead } from "./shared-read";

/* One answer for everyone for a few seconds: asked once, asked again after that, never a kept failure. */

afterEach(() => { vi.useRealTimers(); });

describe("sharedRead", () => {
  it("asks once for all who ask together or soon after, and again once it is old", async () => {
    vi.useFakeTimers();
    let n = 0;
    const read = sharedRead(async () => ++n, 5_000);
    expect(await Promise.all([read(), read(), read()])).toEqual([1, 1, 1]);
    vi.advanceTimersByTime(4_999);
    expect(await read()).toBe(1);
    vi.advanceTimersByTime(1);
    expect(await read()).toBe(2);
  });

  it("within() takes the same answer up to its own age, and what it read serves the others too", async () => {
    vi.useFakeTimers();
    let n = 0;
    const read = sharedRead(async () => ++n, 5_000);
    expect(await read()).toBe(1);
    vi.advanceTimersByTime(29_999);
    expect(await read.within(30_000)).toBe(1);
    vi.advanceTimersByTime(1);
    expect(await read.within(30_000)).toBe(2);
    expect(await read()).toBe(2);
    vi.advanceTimersByTime(5_000);
    expect(await read()).toBe(3);
    expect(await read.within(30_000)).toBe(3);
  });

  it("does not keep a failure: the next one asks again", async () => {
    let down = true;
    const read = sharedRead(async () => { if (down) throw new Error("down"); return "ok"; });
    await expect(read()).rejects.toThrow("down");
    down = false;
    expect(await read()).toBe("ok");
  });

  it("clear() while a read is on its way: the next one gets the new answer, not the old", async () => {
    let value = "lama";
    const waiting: (() => void)[] = [];
    const read = sharedRead(async () => { const mine = value; await new Promise<void>(done => waiting.push(done)); return mine; });
    const first = read();
    value = "baru";
    read.clear();
    const second = read();
    waiting.forEach(done => done());
    expect(await first).toBe("lama");
    expect(await second).toBe("baru");
    expect(await read()).toBe("baru");
  });
});
