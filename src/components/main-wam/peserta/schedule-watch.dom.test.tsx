import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { mainWamApi } from "@/lib/routes";
import { WATCH_INTERVAL_MS, WATCH_JITTER_MS } from "@/lib/main-wam/peserta/watch";
import { ScheduleWatch } from "./Live";

/*
 * An open app and a schedule that changes: ScheduleWatch asks for the version word every 30 seconds while the app is in front
 * and reloads the screen (a little late at random) only when the word is not the one the screen was drawn with.
 */

const router = { refresh: vi.fn(), push: vi.fn(), replace: vi.fn(), back: vi.fn() };
let pathname = "/wam2026";
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => pathname }));

let word = "s5@a|t0@";
const fetched = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify({ ok: true, data: { version: word }, message: "" }), { status: 200, headers: { "content-type": "application/json" } }));
const visibility = (state: "visible" | "hidden") => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state }); document.dispatchEvent(new Event("visibilitychange")); };
const tick = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetched);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  pathname = "/wam2026";
  word = "s5@a|t0@";
  fetched.mockClear();
  Object.values(router).forEach(fn => fn.mockClear());
  visibility("visible");
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("ScheduleWatch", () => {
  it("does nothing while the word stays the one the screen was drawn with", async () => {
    render(<ScheduleWatch initial="s5@a|t0@" />);
    await tick(WATCH_INTERVAL_MS * 3);
    expect(fetched).toHaveBeenCalledTimes(3);
    expect(fetched.mock.calls[0][0]).toBe(mainWamApi.scheduleVersion);
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("reloads the screen once, 0–5 seconds after it sees a change, then holds still while the new word stays", async () => {
    render(<ScheduleWatch initial="s5@a|t0@" />);
    word = "s5@b|t0@"; // panitia saved a session
    await tick(WATCH_INTERVAL_MS);
    expect(router.refresh).not.toHaveBeenCalled(); // not at once: spread out
    await tick(WATCH_JITTER_MS / 2 + 1);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    await tick(WATCH_INTERVAL_MS * 2);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("learns the word from its first read when the layout could not give one, and reloads on the next change", async () => {
    render(<ScheduleWatch initial={null} />);
    await tick(WATCH_INTERVAL_MS);
    expect(router.refresh).not.toHaveBeenCalled();
    word = "s6@c|t0@"; // a session added
    await tick(WATCH_INTERVAL_MS + WATCH_JITTER_MS);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("asks nothing while the app is hidden or offline, and asks at once when it comes back to the front", async () => {
    render(<ScheduleWatch initial="s5@a|t0@" />);
    visibility("hidden");
    await tick(WATCH_INTERVAL_MS * 2);
    expect(fetched).not.toHaveBeenCalled();
    word = "s5@b|t0@";
    visibility("visible");
    await tick(1);
    expect(fetched).toHaveBeenCalledTimes(1);
    await tick(WATCH_JITTER_MS);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    fetched.mockClear();
    await tick(WATCH_INTERVAL_MS * 2);
    expect(fetched).not.toHaveBeenCalled();
  });

  it("a failed read says nothing and tries again next time", async () => {
    render(<ScheduleWatch initial="s5@a|t0@" />);
    fetched.mockRejectedValueOnce(new TypeError("network"));
    await tick(WATCH_INTERVAL_MS);
    expect(router.refresh).not.toHaveBeenCalled();
    word = "s5@z|t0@";
    await tick(WATCH_INTERVAL_MS + WATCH_JITTER_MS);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("keeps to itself on the live quiz and on a camera screen", async () => {
    pathname = "/wam2026/kuis/abc";
    const quiz = render(<ScheduleWatch initial="s5@a|t0@" />);
    await tick(WATCH_INTERVAL_MS * 2);
    expect(fetched).not.toHaveBeenCalled();
    quiz.unmount();
    pathname = "/wam2026/momen/kamera";
    const camera = render(<ScheduleWatch initial="s5@a|t0@" />);
    await tick(WATCH_INTERVAL_MS * 2);
    expect(fetched).not.toHaveBeenCalled();
    camera.unmount();
    // The same screen while WAM 2026 has taken over /wam.
    pathname = "/wam/momen/kamera";
    render(<ScheduleWatch initial="s5@a|t0@" />);
    await tick(WATCH_INTERVAL_MS * 2);
    expect(fetched).not.toHaveBeenCalled();
  });

  it("a new word from a fresh render (the screen was reloaded) is the one it compares with", async () => {
    const { rerender } = render(<ScheduleWatch initial="s5@a|t0@" />);
    word = "s5@b|t0@";
    rerender(<ScheduleWatch initial="s5@b|t0@" />); // the layout read the new word while reloading
    await tick(WATCH_INTERVAL_MS * 2);
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
