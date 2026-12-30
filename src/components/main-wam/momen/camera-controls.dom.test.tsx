import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { ToastProvider } from "@/components/main-wam/ui";
import { sampleSessions } from "@/lib/main-wam/sample";

/* The live viewfinder (owner, 30 Dec 2026): never a mirror, zoom on every phone, flash. */
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/momen/kamera" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
const taken = vi.hoisted(() => ({ zooms: [] as number[], lights: [] as boolean[], light: (): boolean => false }));
vi.mock("./upload/compress", () => ({
  PhotoProblem: class extends Error {},
  frameFile: async (_video: unknown, zoom: number) => { taken.zooms.push(zoom); taken.lights.push(taken.light()); return new File(["x"], "momen.jpg", { type: "image/jpeg" }); },
}));
vi.mock("./upload/sender", () => ({ momenQueue: () => ({ onEvent: () => () => undefined }) }));
vi.mock("./upload/QueueRunner", () => ({ MomenQueueRunner: () => null, useMomenQueue: () => ({ summary: { waiting: 0, offline: false }, items: [] }) }));
const { CameraScreen } = await import("./CameraScreen");

type Set = { zoom?: number; torch?: boolean };
let can: { zoom?: { min: number; max: number }; torch?: boolean } = {};
let asked: Set[] = [];
let refuse: (constraints: MediaTrackConstraints) => boolean = () => false;
const now = (): Set => asked[asked.length - 1] ?? {};
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  HTMLMediaElement.prototype.play = (() => Promise.resolve()) as never;
  URL.createObjectURL = () => "blob:foto";
  URL.revokeObjectURL = () => undefined;
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => {
  can = {}; asked = []; refuse = () => false; taken.zooms = []; taken.lights = []; taken.light = () => now().torch === true;
  window.localStorage.setItem("mw-momen-kamera", "izin");
  window.localStorage.setItem("mw-momen-tag", "tidak");
  Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => ({ state: "granted" }) } });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => {
    const track = { readyState: "live", stop: () => undefined, getCapabilities: () => can, applyConstraints: async (constraints: MediaTrackConstraints) => { if (refuse(constraints)) throw new Error("no"); asked.push(constraints.advanced![0] as Set); } };
    return { getTracks: () => [track] };
  } } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const running = async () => { const video = await waitFor(() => { const found = document.querySelector("video"); expect(found).toBeTruthy(); return found!; }); await act(async () => { fireEvent.playing(video); }); return video; };
const open = async () => { render(<LangProvider lang="id"><ToastProvider><CameraScreen sessions={sampleSessions} nowIso="2027-01-05T15:20:00+07:00" absen migrated initialSession={null} candidates={[]} /></ToastProvider></LangProvider>); return running(); };
const tap = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
const zooms = () => within(screen.getByRole("group", { name: "Zoom" })).getAllByRole("button").map(button => `${button.textContent}${button.getAttribute("aria-pressed") === "true" ? " on" : ""}`);

describe("the front camera", () => {
  it("shows what the photo will show: no mirror", async () => {
    await open();
    await tap("Balik kamera");
    const video = await running();
    expect(video.getAttribute("aria-label")).toBe("Jendela bidik kamera depan");
    expect(video.className).not.toMatch(/mirror/);
    expect(video.style.transform).toBe("");
  });
});

describe("zoom", () => {
  it("without a zoom of the browser's own: cut from the picture, in the viewfinder and in the photo alike", async () => {
    const video = await open();
    expect(zooms()).toEqual(["1× on", "2", "3"]);
    await tap("Zoom 2×");
    expect(zooms()).toEqual(["1", "2× on", "3"]);
    expect(video.style.transform).toBe("scale(2)");
    expect(asked).toEqual([]);
    await tap(/Ambil foto/);
    expect(taken.zooms).toEqual([2]);
  });

  it("with one, the lens zooms and nothing is cut; a browser that refuses the size in the same request gets the zoom alone; the other camera starts at 1×", async () => {
    can = { zoom: { min: 1, max: 4 } };
    refuse = constraints => "width" in constraints;
    const video = await open();
    await tap("Zoom 3×");
    expect(asked).toEqual([{ zoom: 3 }]);
    expect(video.style.transform).toBe("");
    await tap(/Ambil foto/);
    expect(taken.zooms).toEqual([1]);
    cleanup();
    await open();
    await tap("Zoom 3×");
    await tap("Balik kamera");
    await running();
    expect(zooms()[0]).toBe("1× on");
  });

  it("a lens that refuses after all: cut from the picture", async () => {
    can = { zoom: { min: 1, max: 4 } };
    refuse = () => true;
    const video = await open();
    await tap("Zoom 2×");
    expect(video.style.transform).toBe("scale(2)");
  });

  it("two fingers apart zoom in, within the limits", async () => {
    const video = await open();
    const view = video.parentElement!;
    const finger = (type: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number) => fireEvent(view, Object.assign(new MouseEvent(type.toLowerCase(), { bubbles: true, clientX, clientY: 0 }), { pointerId, pointerType: "touch" })); // jsdom has no PointerEvent
    await act(async () => { finger("pointerDown", 1, 100); finger("pointerDown", 2, 200); finger("pointerMove", 2, 250); });
    expect(zooms()).toEqual(["1,5× on", "2", "3"]);
    await act(async () => { finger("pointerMove", 2, 900); });
    expect(zooms()).toEqual(["1", "2", "3× on"]);
    await act(async () => { finger("pointerUp", 1, 100); finger("pointerMove", 2, 110); });
    expect(zooms()).toEqual(["1", "2", "3× on"]);
  });
});

describe("flash", () => {
  it("the back light goes on for the picture and out after it, and keeps the zoom", async () => {
    can = { torch: true, zoom: { min: 1, max: 4 } };
    await open();
    await tap("Zoom 2×");
    expect(screen.getByRole("button", { name: "Flash" }).getAttribute("aria-pressed")).toBe("false");
    await tap("Flash");
    expect(screen.getByRole("button", { name: "Flash" }).getAttribute("aria-pressed")).toBe("true");
    expect(asked.some(set => set.torch)).toBe(false); // only for the picture
    await tap(/Ambil foto/);
    await waitFor(() => expect(taken.lights).toEqual([true]));
    await waitFor(() => expect(now()).toEqual({ zoom: 2, torch: false }));
    expect(asked).toContainEqual({ zoom: 2, torch: true });
  });

  it("the front camera lights with the screen; a phone that keeps its back light to itself says so", async () => {
    taken.light = () => !!document.querySelector("[class*='_glow_']");
    await open();
    await tap("Flash");
    expect(screen.getByRole("button", { name: "Flash" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("Flash belakang tidak bisa dinyalakan dari aplikasi di HP ini.")).toBeTruthy();
    await tap("Balik kamera");
    await running();
    await tap("Flash");
    await tap(/Ambil foto/);
    await waitFor(() => expect(taken.lights).toEqual([true]));
    await waitFor(() => expect(document.querySelector("[class*='_glow_']")).toBeNull());
  });
});
