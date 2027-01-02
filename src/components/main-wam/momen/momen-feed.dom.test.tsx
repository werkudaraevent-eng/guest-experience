import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HEART } from "@/lib/main-wam/momen/reactions";
import { changedSince } from "@/lib/main-wam/changes";
import type { PhotographerNews } from "@/lib/main-wam/fotografer/types";
import type { FeedPhoto, InstanPeek } from "@/lib/main-wam/momen/types";
import { ToastProvider } from "@/components/main-wam/ui";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const requestMock = vi.fn(async (): Promise<unknown> => ({ data: {} }));
vi.mock("@/components/pra-wam/api", () => ({ praWamRequest: (...args: unknown[]) => (requestMock as (...a: unknown[]) => unknown)(...args), errorText: () => "Gagal." }));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: pushMock, back: vi.fn(), refresh: refreshMock }),
  usePathname: () => "/wam2026/momen",
}));

type Sent = { type: "sent"; item: { clientId: string; instan?: boolean }; photoId: string };
const queue = vi.hoisted(() => ({ listeners: new Set<(event: unknown) => void>(), sent: new Map<string, string>() }));
vi.mock("./upload/sender", () => ({
  momenQueue: () => ({
    onEvent: (listener: (event: unknown) => void) => { queue.listeners.add(listener); return () => { queue.listeners.delete(listener); }; },
    sentId: async (id: string) => queue.sent.get(id) ?? null,
  }),
}));

const { timelineSent } = await import("./timelineSent");
const { openSeenQueue, seenHere } = await import("./seenSender");
const { MomenFeed, reactorsLine } = await import("./MomenFeed");
const { forgetPhotographerSeen, markPhotographerSeen } = await import("@/components/main-wam/fotografer/PhotographerNewsLine");
const { ActionsSlotContext } = await import("@/components/main-wam/shell/ShellSlots");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => { pushMock.mockClear(); });
afterEach(() => cleanup());

/** Fake people and posts (public repo: no real names). */
function post(id: string, extra: Partial<FeedPhoto> = {}): FeedPhoto {
  return {
    id,
    owner: { id: `o-${id}`, name: "Rani", photo: null, group: "OPUS" },
    place: "Kereta ke Malang",
    audience: "semua",
    sessionId: null,
    width: 1080,
    height: 1080,
    takenAt: "2027-01-05T10:02:00+07:00",
    visibleAt: "2027-01-05T10:02:00+07:00",
    status: "tampil",
    reactions: [{ emoji: HEART, count: 14, mine: false }, { emoji: "👏", count: 6, mine: false }, { emoji: "🔥", count: 4, mine: false }],
    reactors: [{ id: "p1", name: "Sari", photo: null }, { id: "p2", name: "Laras", photo: null }],
    caption: "Foto bareng dulu sebelum naik kereta.",
    commentCount: 12,
    seen: false,
    mine: false,
    src: { kecil: null, besar: null },
    ...extra,
  };
}

const baseProps = {
  mode: "baru" as const,
  session: null,
  sessionTitle: "Sesi Pembukaan",
  items: [post("a"), post("b", { owner: { id: "o-b", name: "Bagas", photo: null, group: "OPUS" }, place: null, reactions: [], reactors: [], commentCount: 0, seen: true })],
  next: null,
  total: 2,
  startIndex: 0,
  offset: 0,
  mozaik: true,
  migrated: true,
  anyPhotos: true,
  own: null,
  eventName: "WAM 2026",
  me: { name: "Nadia", photo: null },
  nowIso: "2027-01-05T10:05:00+07:00",
  demo: {},
};

const renderFeed = (props: Partial<typeof baseProps> & { instanHref?: string; peek?: InstanPeek | null; news?: PhotographerNews | null } = {}) => render(<ToastProvider><MomenFeed {...baseProps} {...props} /></ToastProvider>);

describe("reactorsLine", () => {
  const words = { and: "dan", others: (n: number) => `${n} lainnya`, count: (n: number) => `${n} reaksi` };
  it("names two people then the rest, or one, or only the count", () => {
    expect(reactorsLine(["Sari", "Laras", "Bagas"], 24, words)).toBe("Sari, Laras, dan 22 lainnya");
    expect(reactorsLine(["Sari"], 4, words)).toBe("Sari dan 3 lainnya");
    expect(reactorsLine(["Sari", "Laras"], 2, words)).toBe("Sari dan Laras");
    expect(reactorsLine(["Sari"], 1, words)).toBe("Sari");
    expect(reactorsLine([], 7, words)).toBe("7 reaksi");
  });
});

describe("MomenFeed", () => {
  it("puts the Galeri icon-only link to the left of Posting in ShellActions", () => {
    const slot = document.createElement("div");
    document.body.append(slot);
    render(
      <ActionsSlotContext.Provider value={slot}>
        <ToastProvider><MomenFeed {...baseProps} /></ToastProvider>
      </ActionsSlotContext.Provider>,
    );
    const links = [...slot.querySelectorAll("a")];
    expect(links.map(link => [link.getAttribute("aria-label") ?? link.textContent, link.getAttribute("href")])).toEqual([
      ["Galeri", "/wam2026/momen/galeri"],
      ["Posting", "/wam2026/momen/kamera"],
    ]);
    slot.remove();
  });

  it("opens Instan from the corner stack: its own photos and count, never the Timeline's; still there with none; gone before the migration", () => {
    const peek = { unseen: 1, thumbs: [post("i")], ids: ["i"] };
    const { rerender } = renderFeed({ peek });
    fireEvent.click(screen.getByRole("button", { name: "Buka Momen Instan, 1 foto belum dilihat" }));
    expect(pushMock).toHaveBeenCalledWith("/wam2026/momen/instan");

    pushMock.mockClear();
    rerender(<ToastProvider><MomenFeed {...baseProps} peek={peek} instanHref="/dev-preview/wam2026/momen?layar=M01-instan" /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: /^Buka Momen Instan/ }));
    expect(pushMock).toHaveBeenCalledWith("/dev-preview/wam2026/momen?layar=M01-instan");

    rerender(<ToastProvider><MomenFeed {...baseProps} peek={{ unseen: 0, thumbs: [], ids: [] }} /></ToastProvider>);
    expect(screen.getByRole("button", { name: "Buka Momen Instan" })).toBeTruthy();
    // Unseen Timeline posts say nothing about Instan.
    rerender(<ToastProvider><MomenFeed {...baseProps} peek={null} /></ToastProvider>);
    expect(screen.queryByRole("button", { name: /^Buka Momen Instan/ })).toBeNull();
  });

  it("the corner leaves out what this phone has just seen in Instan, and asks again once the server has the marks", async () => {
    const peek = { unseen: 3, thumbs: [post("i"), post("j"), post("k")], ids: ["i", "j", "k"] };
    seenHere.add("i");
    renderFeed({ peek, demo: undefined as never });
    expect(screen.getByRole("button", { name: "Buka Momen Instan, 2 foto belum dilihat" })).toBeTruthy();
    cleanup();
    seenHere.add("j"); seenHere.add("k");
    renderFeed({ peek, demo: undefined as never });
    const corner = screen.getByRole("button", { name: "Buka Momen Instan" });
    expect(corner.querySelectorAll("[data-pos]")).toHaveLength(1);
    expect(corner.querySelector("[data-empty]")).toBeTruthy();

    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200 })));
    refreshMock.mockClear();
    const { queue: marks, close } = openSeenQueue();
    marks.add("00000000-0000-4000-8000-000000000001");
    await act(async () => { await marks.flush(); });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    close();
    seenHere.clear();
    vi.unstubAllGlobals();
  });

  describe("the page stays at the post that is commented on", () => {
    /* A page of one column: post i starts at i * 700; its "Tulis komentar" ends 20 above the next one. The screen is 800 high. */
    const page = { y: 0, keyboard: 0, order: ["a", "b"] };
    const viewport = Object.assign(new EventTarget(), { offsetTop: 0, scale: 1 }) as EventTarget & { offsetTop: number; scale: number; height?: number };
    Object.defineProperty(viewport, "height", { get: () => 800 - page.keyboard });
    const scrollBy = vi.fn((to: { top: number }) => { page.y += to.top; });
    const topOf = (id: string) => page.order.indexOf(id) * 700 - page.y;
    beforeEach(() => {
      Object.assign(page, { y: 0, keyboard: 0, order: ["a", "b"] });
      scrollBy.mockClear();
      vi.stubGlobal("visualViewport", viewport);
      vi.stubGlobal("scrollBy", scrollBy);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const box = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 0, right: 0, width: 0, x: 0, y: top }) as DOMRect;
        if (this.tagName === "FORM") { const bottom = 800 - Number.parseInt(this.style.bottom || "0", 10); return box(bottom - 70, bottom); }
        const id = this.closest<HTMLElement>("[data-photo]")?.dataset.photo;
        if (!id) return box(0, 0);
        return this.hasAttribute("data-photo") ? box(topOf(id), topOf(id) + 676) : box(topOf(id) + 620, topOf(id) + 680);
      });
    });
    afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
    const keyboard = (height: number) => act(() => { page.keyboard = height; viewport.dispatchEvent(new Event("resize")); });

    it("the typing bar stands on the keyboard with that post right above it, also after the phone moved the page or a post came in", () => {
      page.y = 100;
      const { rerender } = renderFeed();
      fireEvent.click(within(screen.getAllByRole("article")[0]).getByRole("button", { name: /Tulis komentar/ }));
      const bar = screen.getByRole("form", { name: "Tulis komentar untuk Rani" });
      expect(scrollBy).not.toHaveBeenCalled(); // the row is in view and there is no keyboard: nothing moves
      keyboard(300);
      expect(bar.style.bottom).toBe("300px");
      expect(topOf("a") + 680).toBe(800 - 300 - 70);
      act(() => { page.y += 300; window.dispatchEvent(new Event("scroll")); });
      expect(topOf("a") + 680).toBe(430);
      page.order = ["c", "a", "b"];
      rerender(<ToastProvider><MomenFeed {...baseProps} items={[post("c"), ...baseProps.items]} nowIso="2027-01-05T10:06:00+07:00" /></ToastProvider>);
      expect(topOf("a") + 680).toBe(430);
      keyboard(0);
      expect(bar.style.bottom).toBe("0px");
    });

    it("the comments' sheet: that post is still at the same place when it closes; then the page is the person's again", () => {
      page.y = 650;
      renderFeed();
      fireEvent.click(within(screen.getAllByRole("article")[0]).getByRole("button", { name: /^Lihat semua/ }));
      act(() => { page.y += 336; window.dispatchEvent(new Event("scroll")); });
      expect(page.y).toBe(650);
      fireEvent.click(within(screen.getByRole("dialog", { name: "Komentar" })).getByRole("button", { name: "Tutup" }));
      act(() => { page.y += 336; window.dispatchEvent(new Event("scroll")); });
      expect(page.y).toBe(650);
      fireEvent.pointerDown(document.body);
      act(() => { page.y += 200; window.dispatchEvent(new Event("scroll")); });
      expect(page.y).toBe(850);
    });
  });

  it("Muat lagi brings the older posts, and is gone on the last page", async () => {
    const { container } = renderFeed({ next: "s~2027-01-05T03:02:00+00:00~x" as never });
    requestMock.mockResolvedValueOnce({ data: { items: [post("a"), post("c")], next: null } });
    fireEvent.click(screen.getByRole("button", { name: "Muat lagi" }));
    await waitFor(() => expect(container.querySelectorAll("[data-photo]")).toHaveLength(3));
    expect(screen.queryByRole("button", { name: "Muat lagi" })).toBeNull();
  });

  it("layout B: avatar, name, time, place and kelompok at the top of the photo; under it only the bold name and the status", () => {
    const { container } = renderFeed();
    const [first, second] = screen.getAllByRole("article");
    const head = first.querySelector('[class*="photoHead"]')!;
    expect(head.closest('[class*="photoBox"]')).toBeTruthy();
    expect(head.querySelector('[class*="avatar"]')).toBeTruthy();
    expect(head.querySelector('[class*="photoHeadName"]')!.textContent).toBe("Rani");
    expect(head.querySelector('[class*="photoHeadSub"]')!.textContent).toBe("10.02 di Kereta ke Malang · OPUS");
    // No place: the session's title stands in.
    expect(second.querySelector('[class*="photoHeadSub"]')!.textContent).toMatch(/ di Sesi Pembukaan · OPUS$/);

    // Under the photo: the name in bold runs into the status in one paragraph; no avatar and no time or place there.
    const body = first.querySelector('[class*="postBody"]')!;
    const caption = body.querySelector('[class*="postCaption"]')!;
    expect(caption.textContent).toBe("Rani Foto bareng dulu sebelum naik kereta.");
    expect(caption.querySelector('[class*="postAuthor"]')!.textContent).toBe("Rani");
    expect(within(body as HTMLElement).queryByText(/Kereta ke Malang/)).toBeNull();
    expect(body.querySelector('[class*="postCaption"] [class*="avatar"]')).toBeNull();
    expect(body.firstElementChild).toBe(caption);
    expect(container.querySelector('[class*="byline"]')).toBeNull();

    expect(within(first).queryByRole("button", { name: /^(Suka|Komentar|Tambah reaksi|\d+ komentar)$/ })).toBeNull();
    expect(within(first).getByRole("button", { name: "24 reaksi, lihat siapa saja" })).toBeTruthy();
    expect(within(first).getByText("Foto bareng dulu sebelum naik kereta.")).toBeTruthy();
    expect(within(first).getByRole("button", { name: "Lihat semua 12 komentar" })).toBeTruthy();
    // No reactions yet: a small "Beri reaksi" instead of the row; no comments: no "Lihat semua".
    expect(within(second).getByRole("button", { name: "Beri reaksi" })).toBeTruthy();
    expect(within(second).queryByRole("button", { name: /Lihat semua/ })).toBeNull();
  });

  it("offers the comment list only when there are more comments than the ones already shown", () => {
    const latest = (n: number) => Array.from({ length: n }, (_, index) => ({ name: "Sari", body: `Komentar ${index + 1}` }));
    renderFeed({ items: [post("one", { commentCount: 1, latestComments: latest(1) }), post("two", { commentCount: 2, latestComments: latest(2) }), post("three", { commentCount: 3, latestComments: latest(2) }), post("unseen", { commentCount: 1, latestComments: [] })] });
    const [one, two, three, unseen] = screen.getAllByRole("article");
    expect(within(one).getByText("Komentar 1")).toBeTruthy();
    expect(within(one).queryByRole("button", { name: /^Lihat/ })).toBeNull();
    expect(within(two).queryByRole("button", { name: /^Lihat/ })).toBeNull();
    expect(within(three).getByRole("button", { name: "Lihat semua 3 komentar" })).toBeTruthy();
    expect(within(unseen).getByRole("button", { name: "Lihat 1 komentar" })).toBeTruthy();

    // With every comment shown the line itself still opens the list, which is where a comment is reported.
    fireEvent.click(within(one).getByRole("button", { name: "Sari Komentar 1" }));
    const sheet = screen.getByRole("dialog");
    fireEvent.keyDown(sheet, { key: "Escape" });

    // A comment just sent is not in the shown ones yet: the way to it comes back.
    fireEvent.click(within(one).getByRole("button", { name: /Tulis komentar/ }));
    fireEvent.change(screen.getByPlaceholderText("Tulis komentar untuk Rani"), { target: { value: "Seru" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim komentar" }));
    expect(within(one).getByRole("button", { name: "Lihat semua 2 komentar" })).toBeTruthy();
  });

  it("opens the row pop-up from the reaction icons, picks a reaction, and opens Lainnya", () => {
    renderFeed();
    const first = screen.getAllByRole("article")[0];
    const icons = within(first).getByRole("button", { name: "Beri reaksi" });
    fireEvent.click(icons);
    expect(icons.getAttribute("aria-expanded")).toBe("true");
    const popup = within(first).getByRole("group", { name: "Reaksi cepat" });
    expect(within(popup).getByRole("button", { name: "Pilih reaksi lain" }).textContent).toContain("Lainnya");

    fireEvent.click(within(popup).getByRole("button", { name: "Reaksi 😂" }));
    expect(within(first).queryByRole("group", { name: "Reaksi cepat" })).toBeNull();
    expect(within(first).getByRole("button", { name: "25 reaksi, lihat siapa saja" })).toBeTruthy();
    expect(within(first).getByRole("button", { name: "Ubah reaksi, pilihanmu 😂" })).toBeTruthy();

    // Escape closes the pop-up; Lainnya opens the sheet of every reaction.
    fireEvent.click(within(first).getByRole("button", { name: "Ubah reaksi, pilihanmu 😂" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(within(first).queryByRole("group", { name: "Reaksi cepat" })).toBeNull();
    fireEvent.click(within(first).getByRole("button", { name: "Ubah reaksi, pilihanmu 😂" }));
    fireEvent.click(within(first).getByRole("button", { name: "Pilih reaksi lain" }));
    expect(screen.getByRole("dialog", { name: "Pilih reaksi" })).toBeTruthy();
  });

  it("opens who reacted from the count in the photo", () => {
    renderFeed();
    const first = screen.getAllByRole("article")[0];
    fireEvent.click(within(first).getByRole("button", { name: "24 reaksi, lihat siapa saja" }));
    expect(screen.getByRole("dialog", { name: /^Reaksi/ })).toBeTruthy();
  });

  it("shows the tagged count in the photo and lists the names on tap; none tagged, no button", () => {
    const items = baseProps.items.map((item, index) => (index === 0 ? { ...item, tagged: [{ id: "t1", name: "Bimo", photo: null }, { id: "t2", name: "Dara", photo: null }] } : item));
    render(<ToastProvider><MomenFeed {...baseProps} items={items} /></ToastProvider>);
    const [first, second] = screen.getAllByRole("article");
    expect(within(second).queryByRole("button", { name: /orang ditandai/ })).toBeNull();
    fireEvent.click(within(first).getByRole("button", { name: "2 orang ditandai, lihat siapa saja" }));
    const sheet = screen.getByRole("dialog", { name: "Ditandai di foto ini" });
    expect(within(sheet).getByText("Bimo")).toBeTruthy();
    expect(within(sheet).getByText("Dara")).toBeTruthy();
  });

  it("opens the typing bar from Tulis komentar, sends, updates the count and closes; Escape closes too", () => {
    renderFeed();
    const first = screen.getAllByRole("article")[0];
    fireEvent.click(within(first).getByRole("button", { name: /Tulis komentar/ }));
    const bar = screen.getByRole("form", { name: "Tulis komentar untuk Rani" });
    const input = within(bar).getByPlaceholderText("Tulis komentar untuk Rani") as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    const send = within(bar).getByRole("button", { name: "Kirim komentar" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);

    fireEvent.change(input, { target: { value: "Seru banget" } });
    fireEvent.click(send);
    expect(screen.queryByRole("form", { name: "Tulis komentar untuk Rani" })).toBeNull();
    expect(within(first).getByRole("button", { name: "Lihat semua 13 komentar" })).toBeTruthy();

    fireEvent.click(within(first).getByRole("button", { name: /Tulis komentar/ }));
    expect(screen.getByRole("form", { name: "Tulis komentar untuk Rani" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("form", { name: "Tulis komentar untuk Rani" })).toBeNull();
  });

  describe("the options of a photo", () => {
    const live = (items: FeedPhoto[]) => renderFeed({ items, demo: undefined as never });
    const openOptions = (card: HTMLElement) => fireEvent.click(within(card).getByRole("button", { name: "Pilihan foto" }));
    beforeEach(() => { requestMock.mockClear(); });

    it("reports another person's post: the reason is sent, the post makes way for a line, Tampilkan lagi brings it back", async () => {
      live([post("a"), post("b")]);
      openOptions(screen.getAllByRole("article")[0]);
      expect(screen.queryByRole("button", { name: "Hapus foto" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Laporkan foto" }));

      const sheet = screen.getByRole("dialog", { name: "Laporkan foto" });
      fireEvent.click(within(sheet).getAllByRole("radio")[0]);
      fireEvent.click(within(sheet).getByRole("button", { name: "Kirim laporan" }));
      const line = await screen.findByRole("article", { name: "Foto disembunyikan untukmu" });
      expect(requestMock).toHaveBeenCalledWith("/api/wam/acara/momen/a/laporan", { method: "POST", json: expect.objectContaining({ reason: expect.any(String) }) });
      expect(screen.getAllByRole("article")).toHaveLength(2);
      expect(within(line).queryByRole("button", { name: "Pilihan foto" })).toBeNull();

      fireEvent.click(within(line).getByRole("button", { name: "Tampilkan lagi" }));
      await waitFor(() => expect(screen.queryByRole("article", { name: "Foto disembunyikan untukmu" })).toBeNull());
      expect(requestMock).toHaveBeenLastCalledWith("/api/wam/acara/momen/a/laporan", { method: "DELETE" });
    });

    it("a report that fails keeps the sheet open and the post in place", async () => {
      live([post("a")]);
      openOptions(screen.getByRole("article"));
      fireEvent.click(screen.getByRole("button", { name: "Laporkan foto" }));
      const sheet = screen.getByRole("dialog", { name: "Laporkan foto" });
      fireEvent.click(within(sheet).getAllByRole("radio")[0]);
      requestMock.mockRejectedValueOnce(new Error("Koneksi putus."));
      fireEvent.click(within(sheet).getByRole("button", { name: "Kirim laporan" }));
      expect((await within(sheet).findByRole("alert")).textContent).toBe("Koneksi putus.");
      expect(screen.queryByRole("article", { name: "Foto disembunyikan untukmu" })).toBeNull();
    });

    it("one's own post offers Hapus foto instead, after a confirmation; a nominated photo (409) stays", async () => {
      live([post("a", { mine: true }), post("b")]);
      const remove = () => {
        openOptions(screen.getAllByRole("article")[0]);
        expect(screen.queryByRole("button", { name: "Laporkan foto" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Hapus foto" }));
        expect(requestMock).not.toHaveBeenCalled();
        fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hapus foto" }));
      };
      requestMock.mockRejectedValueOnce(Object.assign(new Error("Dinominasikan."), { status: 409 }));
      remove();
      await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
      expect(screen.getAllByRole("article")).toHaveLength(2);

      requestMock.mockClear();
      remove();
      await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(1));
      expect(requestMock).toHaveBeenCalledWith("/api/wam/acara/momen/a", { method: "DELETE" });
    });
  });
});

describe("the Timeline stays current", () => {
  const names = () => screen.queryAllByRole("article").map(article => article.getAttribute("data-photo"));
  const live = { ...baseProps, demo: undefined };
  const feed = (items: FeedPhoto[]) => <ToastProvider><MomenFeed {...live} items={items} /></ToastProvider>;
  const mine = post("new", { mine: true, takenAt: "2027-01-05T10:06:00+07:00" });
  const firstPage = () => { requestMock.mockClear(); requestMock.mockImplementation(async () => ({ data: { items: [mine, ...baseProps.items], next: null, total: 3, sessions: null, migrated: true } })); };
  const tell = (event: Sent) => act(async () => { queue.sent.set(event.item.clientId, event.photoId); queue.listeners.forEach(listener => listener(event)); });
  const scrollTo = vi.fn();
  beforeEach(() => { queue.listeners.clear(); queue.sent.clear(); timelineSent.clear(); firstPage(); scrollTo.mockClear(); window.scrollTo = scrollTo as never; });
  afterEach(() => { requestMock.mockReset(); requestMock.mockImplementation(async () => ({ data: {} })); });

  it("the server's newer answer for the same screen shows in place", () => {
    const view = render(feed(baseProps.items));
    expect(names()).toEqual(["a", "b"]);
    view.rerender(feed([mine, ...baseProps.items]));
    expect(names()).toEqual(["new", "a", "b"]);
  });

  it("a page read before the post was saved, arriving after the list that has it, takes nothing away; a newer one counts", async () => {
    const at = (items: FeedPhoto[], nowIso: string) => <ToastProvider><MomenFeed {...live} items={items} nowIso={nowIso} /></ToastProvider>;
    requestMock.mockImplementation(async () => ({ data: { items: [mine, ...baseProps.items], next: null, total: 3, sessions: null, migrated: true, readAt: "2027-01-05T10:06:02+07:00" } }));
    const view = render(at(baseProps.items, "2027-01-05T10:06:00+07:00"));
    await tell({ type: "sent", item: { clientId: "c-1" }, photoId: "new" });
    const drawn = Date.now();
    view.rerender(at([...baseProps.items], "2027-01-05T10:06:01+07:00"));
    expect(names()).toEqual(["new", "a", "b"]);
    expect(changedSince(drawn)).toBe(true);
    view.rerender(at([baseProps.items[1]], "2027-01-05T10:06:03+07:00"));
    expect(names()).toEqual(["b"]);
  });

  it("back from the camera: at the top, and the post appears once the server has it; an Instan asks nothing", async () => {
    timelineSent.tell(["c-1"]);
    render(feed(baseProps.items));
    await act(async () => undefined);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
    expect(timelineSent.get()).toEqual([]);
    expect(names()).toEqual(["a", "b"]);
    await tell({ type: "sent", item: { clientId: "i-1", instan: true }, photoId: "instan" });
    expect(names()).toEqual(["a", "b"]);
    await tell({ type: "sent", item: { clientId: "c-1" }, photoId: "new" });
    expect(names()).toEqual(["new", "a", "b"]);
  });

  it("a post the server got before this screen was up is read at once", async () => {
    queue.sent.set("c-1", "new");
    timelineSent.tell(["c-1"]);
    render(feed(baseProps.items));
    await waitFor(() => expect(names()).toEqual(["new", "a", "b"]));
  });

  it("Batalkan takes the post off, and a late answer does not bring it back; opened without a new post the scroll is left alone", async () => {
    render(feed(baseProps.items));
    expect(scrollTo).not.toHaveBeenCalled();
    await tell({ type: "sent", item: { clientId: "c-1" }, photoId: "new" });
    expect(names()).toEqual(["new", "a", "b"]);
    await act(async () => { timelineSent.cancelled(["c-1"]); });
    expect(names()).toEqual(["a", "b"]);
    await tell({ type: "sent", item: { clientId: "c-2" }, photoId: "other" });
    expect(names()).toEqual(["a", "b"]);
  });
});

describe("the photographers' new photos", () => {
  const news: PhotographerNews = { count: 24, more: false, thumbs: ["https://x/1.jpg", "https://x/2.jpg"], newest: "2027-01-05T03:00:00.000Z" };
  beforeEach(() => forgetPhotographerSeen());

  it("says how many above the posts, with a way straight to the Fotografer tab", () => {
    renderFeed({ news });
    const line = screen.getByRole("region", { name: "24 foto baru dari fotografer" });
    expect(within(line).getByRole("link", { name: "Lihat foto dari fotografer" }).getAttribute("href")).toMatch(/\/momen\/galeri\?tab=fotografer$/);
    expect(line.compareDocumentPosition(screen.getAllByRole("article")[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("says 99+ when there are more, and nothing when there are none", () => {
    renderFeed({ news: { ...news, count: 99, more: true } });
    expect(screen.getByText("99+ foto baru dari fotografer")).toBeTruthy();
    cleanup();
    renderFeed({ news: null });
    expect(screen.queryByText(/dari fotografer/)).toBeNull();
  });

  it("goes as soon as the tab was opened, also from a screen kept from before, and comes back for a later photo", () => {
    renderFeed({ news });
    act(() => markPhotographerSeen("2027-01-05T03:00:01.000Z"));
    expect(screen.queryByText(/dari fotografer/)).toBeNull();
    expect(document.cookie).toContain(`mw_foto_fotografer=${Date.parse("2027-01-05T03:00:01.000Z")}`);
    cleanup();
    renderFeed({ news: { ...news, count: 1, newest: "2027-01-05T04:00:00.000Z" } });
    expect(screen.getByText("1 foto baru dari fotografer")).toBeTruthy();
  });
});
