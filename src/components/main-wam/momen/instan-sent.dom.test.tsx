import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/main-wam/ui";
import { sampleFeedSemua } from "@/lib/main-wam/momen/sample";
import { mainWamPath } from "@/lib/routes";

/* Back on Instan after the camera sent one (owner, 29 Dec 2026): the popup, Batalkan, "Ambil lagi", and the photo itself in front. */

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push, back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/momen/instan" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
const queue = vi.hoisted(() => ({ cancelled: [] as string[], sent: null as string | null, tell: null as ((event: { type: string; item: { clientId: string } }) => void) | null }));
vi.mock("./upload/sender", () => ({ momenQueue: () => ({ cancel: async (id: string) => { queue.cancelled.push(id); }, sentId: async () => queue.sent, onEvent: (listener: typeof queue.tell) => { queue.tell = listener; return () => { queue.tell = null; }; } }) }));
vi.mock("./upload/QueueRunner", () => ({ MomenQueueRunner: () => null }));
const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/pra-wam/api", () => ({ praWamRequest: request, errorText: () => "Gagal." }));

const { MomenStack } = await import("./MomenStack");
const { instanSent } = await import("./instanSent");

const others = sampleFeedSemua.filter(photo => !photo.mine).slice(0, 2).map(photo => ({ ...photo, seen: false }));
const mine = { ...others[0], id: "99999999-9999-4999-8999-999999999999", mine: true };
const page = () => <ToastProvider><MomenStack instan mode="baru" session={null} sessionTitle={null} items={others} next={null} total={2} startIndex={0} offset={0}
  mozaik migrated anyPhotos own={null} eventName="WAM 2026" nowIso={new Date().toISOString()} /></ToastProvider>;
const tell = (ago = 0, deferred = false, gap = 300_000) => { const at = Date.now() - ago; act(() => instanSent.tell({ clientId: "c1", thumb: "blob:foto", at, next: at + gap, deferred })); };

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  URL.revokeObjectURL = vi.fn();
});
beforeEach(() => { queue.cancelled = []; queue.sent = null; push.mockClear(); request.mockReset(); request.mockResolvedValue({ data: { items: [], next: null, total: 0 } }); });
afterEach(() => { cleanup(); act(() => instanSent.clear()); });

describe("after an Instan is sent", () => {
  it("says so in a popup on Instan, with the time until the next one when Admin set a pause; \"Lihat Instan\" closes it for good", () => {
    tell();
    const first = render(page());
    expect(screen.getByRole("dialog", { name: "Instan terkirim" })).toBeTruthy();
    expect(screen.getByText(/^Bisa kirim lagi dalam (5\.00|4\.59)$/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat Instan" }));
    expect(screen.queryByRole("dialog", { name: "Instan terkirim" })).toBeNull();
    first.unmount();
    render(page());
    expect(screen.queryByRole("dialog", { name: "Instan terkirim" })).toBeNull();
    expect(queue.cancelled).toEqual([]);
  });

  it("Batalkan takes the photo back within its five seconds", async () => {
    tell();
    render(page());
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Batalkan" })); });
    expect(queue.cancelled).toEqual(["c1"]);
    expect(screen.queryByRole("dialog", { name: "Instan terkirim" })).toBeNull();
  });

  it("then offers \"Ambil lagi\", which waits for the five minutes and opens the Instan camera", () => {
    tell(60_000);
    render(page());
    expect(screen.queryByRole("button", { name: "Batalkan" })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Ambil lagi" }).disabled).toBe(true);
    tell(301_000);
    cleanup();
    render(page());
    expect(screen.getByText("Kamu sudah bisa kirim lagi")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ambil lagi" }));
    expect(push).toHaveBeenCalledWith(mainWamPath.camera({ ke: "instan" }));
  });

  it("without a pause it says nothing about waiting, and \"Ambil lagi\" works at once after Batalkan", () => {
    tell(0, false, 0);
    render(page());
    expect(screen.getByRole("dialog", { name: "Instan terkirim" })).toBeTruthy();
    expect(screen.queryByText(/kirim lagi/)).toBeNull();
    expect(screen.getByRole("button", { name: "Batalkan" })).toBeTruthy();
    cleanup();
    tell(6_000, false, 0);
    render(page());
    expect(screen.queryByText(/kirim lagi/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ambil lagi" }));
    expect(push).toHaveBeenCalledWith(mainWamPath.camera({ ke: "instan" }));
  });

  it("without a pause Batalkan still gives way to \"Ambil lagi\" while the popup stays open", () => {
    vi.useFakeTimers();
    try {
      tell(0, false, 0);
      render(page());
      expect(screen.getByRole("button", { name: "Batalkan" })).toBeTruthy();
      act(() => { vi.advanceTimersByTime(6_000); });
      expect(screen.queryByRole("button", { name: "Batalkan" })).toBeNull();
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Ambil lagi" }).disabled).toBe(false);
    } finally { vi.useRealTimers(); }
  });

  it("without a signal it says the photo is kept and goes later", () => {
    tell(0, true);
    render(page());
    expect(screen.getByRole("dialog", { name: "Instan tersimpan" })).toBeTruthy();
    expect(screen.getByText("Akan terkirim saat online")).toBeTruthy();
  });

  it("makes way when the server refuses the photo after all, not when another one fails", () => {
    tell();
    render(page());
    act(() => queue.tell!({ type: "failed", item: { clientId: "c0" } }));
    expect(screen.getByRole("dialog", { name: "Instan terkirim" })).toBeTruthy();
    act(() => queue.tell!({ type: "failed", item: { clientId: "c1" } }));
    expect(screen.queryByRole("dialog", { name: "Instan terkirim" })).toBeNull();
  });

  it("puts the photo itself in front once the server has it", async () => {
    queue.sent = mine.id;
    request.mockResolvedValue({ data: { items: [mine, ...others], next: null, total: 3 } });
    tell();
    render(page());
    await waitFor(() => expect(screen.getByRole("group", { name: /^Foto ke-1 dari 3 foto baru/, hidden: true })).toBeTruthy());
  });
});
