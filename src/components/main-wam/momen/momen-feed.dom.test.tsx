import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QUICK_REACTIONS, reactionTotal } from "@/lib/main-wam/momen/reactions";
import { sampleFeedSemua } from "@/lib/main-wam/momen/sample";
import { ToastProvider } from "@/components/main-wam/ui";

const pushMock = vi.fn();

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: pushMock, back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/wam2026/momen",
}));

const { MomenFeed } = await import("./MomenFeed");
const { ActionsSlotContext } = await import("@/components/main-wam/shell/ShellSlots");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => { pushMock.mockClear(); });
afterEach(() => cleanup());

const baseProps = {
  mode: "baru" as const,
  session: null,
  sessionTitle: "Sesi Pembukaan",
  items: sampleFeedSemua.slice(0, 2).map(item => ({ ...item, mine: false })),
  next: null,
  total: 2,
  startIndex: 0,
  offset: 0,
  mozaik: true,
  migrated: true,
  anyPhotos: true,
  own: null,
  eventName: "WAM 2026",
  nowIso: "2027-01-05T10:05:00+07:00",
  demo: {},
};

describe("MomenFeed", () => {
  it("puts the Galeri icon-only link to the left of Posting in ShellActions (Mozaik opens from Galeri) and removes feed Mozaik cards and top switch", () => {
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
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText(/Mozaik WAM 2026|Lihat Mozaik lengkap/)).toBeNull();
    slot.remove();
  });

  it("navigates to /wam2026/momen/instan (or custom instanHref) from the right-edge peek trigger", () => {
    const { rerender } = render(<ToastProvider><MomenFeed {...baseProps} /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Buka Momen Instan" }));
    expect(pushMock).toHaveBeenCalledWith("/wam2026/momen/instan");

    pushMock.mockClear();
    rerender(<ToastProvider><MomenFeed {...baseProps} instanHref="/dev-preview/wam2026/momen?layar=M01-instan" /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Buka Momen Instan" }));
    expect(pushMock).toHaveBeenCalledWith("/dev-preview/wam2026/momen?layar=M01-instan");
  });

  it("renders headerless IG-style cards with author below photo and reaction summary inside the photo", () => {
    render(<ToastProvider><MomenFeed {...baseProps} /></ToastProvider>);
    const firstPhoto = baseProps.items[0];
    const firstPost = screen.getAllByRole("article")[0];
    const photoBox = firstPost.firstElementChild as HTMLElement;
    const bodyBox = firstPost.children[1] as HTMLElement;

    expect(photoBox.querySelector("img, span")).toBeTruthy();
    expect(within(photoBox).queryByText(firstPhoto.owner.name)).toBeNull();
    expect(within(bodyBox).getByText(firstPhoto.owner.name)).toBeTruthy();
    if (firstPhoto.caption) {
      expect(within(bodyBox).getByText(firstPhoto.caption)).toBeTruthy();
    }

    const total = reactionTotal(firstPhoto.reactions);
    if (total > 0) {
      expect(within(photoBox).getByRole("button", { name: new RegExp(`${total} reaksi`) })).toBeTruthy();
    }
    expect(firstPost.textContent).not.toMatch(/Reaksi|komentar/i);
  });

  it("uses the exact same 8 quick reactions as Instan and updates reaction summary count optimistically", () => {
    render(<ToastProvider><MomenFeed {...baseProps} /></ToastProvider>);
    const firstPhoto = baseProps.items[0];
    const initialTotal = reactionTotal(firstPhoto.reactions);
    const firstPost = screen.getAllByRole("article")[0];

    fireEvent.click(within(firstPost).getByRole("button", { name: /Tambah reaksi|Ubah reaksi/ }));
    const picker = within(firstPost).getByRole("group", { name: "Reaksi cepat" });
    const options = within(picker).getAllByRole("button");
    expect(options).toHaveLength(QUICK_REACTIONS.length);
    for (const emoji of QUICK_REACTIONS) {
      expect(within(picker).getByRole("button", { name: new RegExp(emoji) })).toBeTruthy();
    }

    fireEvent.click(within(picker).getByRole("button", { name: new RegExp(QUICK_REACTIONS[2]) }));
    const updatedTotal = initialTotal + 1;
    expect(within(firstPost).getByRole("button", { name: new RegExp(`${updatedTotal} reaksi`) })).toBeTruthy();
    expect(within(firstPost).queryByRole("group", { name: "Reaksi cepat" })).toBeNull();
    expect(within(firstPost).getByRole("button", { name: new RegExp(`Ubah reaksi, pilihanmu ${QUICK_REACTIONS[2]}`) })).toBeTruthy();
  });
});
