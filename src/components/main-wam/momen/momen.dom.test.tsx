import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HEART, withReaction } from "@/lib/main-wam/momen/reactions";
import { sampleFeedSemua, sampleMosaic, sampleReactions, sampleReactors } from "@/lib/main-wam/momen/sample";
import { sampleSessionIds, sampleSessions } from "@/lib/main-wam/sample";
import { mainWamApi } from "@/lib/routes";
import { ToastProvider } from "@/components/main-wam/ui";

/* Momen's key components in a browser-like DOM: the stack (gestures have buttons), M04, the camera's chips, the Mozaik's switch. */

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn(), back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/momen" }));
/** The server's answer to a reaction: the photo's reactions with the person's emoji in (PUT) or out (DELETE), from sample photo 3 (24 reactions). */
const request = vi.fn(async (...args: unknown[]) => {
  const options = (args[1] ?? {}) as { method?: string; json?: { emoji: string } };
  if (!options.method) return { data: { reactors: sampleReactors(sampleReactions(24)) }, message: "" };
  const base = sampleReactions(24);
  return { data: { reactions: options.method === "PUT" ? withReaction(base, options.json!.emoji) : base }, message: "" };
});
vi.mock("@/components/pra-wam/api", () => ({ praWamRequest: (...args: unknown[]) => request(...args), errorText: () => "Gagal." }));

const { StackDeck } = await import("./StackDeck");
const { ReportSheet } = await import("./MomenSheets");
const { MomenStack } = await import("./MomenStack");
const { CameraScreen } = await import("./CameraScreen");
const { Mosaic } = await import("./Mosaic");
const { MosaicCanvas } = await import("./MosaicCanvas");
const { StackSkeleton } = await import("./Skeletons");
const { ActionsSlotContext } = await import("@/components/main-wam/shell/ShellSlots");
const { CLUSTER_REACTIONS } = await import("./Reactions");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026/momen"); request.mockClear(); replace.mockClear(); });
afterEach(() => cleanup());

const now = new Date("2027-01-05T10:05:00+07:00");

describe("the stack", () => {
  it("shows at most three cards; they are swiped, the arrow keys are the keyboard's way, and there is no next or previous button", () => {
    const onIndex = vi.fn();
    render(<StackDeck items={sampleFeedSemua} index={2} onIndex={onIndex} onLike={() => undefined} now={now} label="Momen" describe={index => `${index + 1} dari 24`} />);
    const region = screen.getByRole("region", { name: "Momen" });
    expect(region.getAttribute("aria-roledescription")).toBe("carousel");
    expect(region.querySelectorAll("[data-place]")).toHaveLength(3);
    expect(screen.getByRole("group", { name: /^3 dari 24./ }).getAttribute("aria-label")).toBe("3 dari 24. Foto oleh Dimas, 10.02");
    // n02: the next unseen photo peeks behind the front one (straight, no tilt); only the front card is spoken.
    const [front, next, later] = [...region.querySelectorAll<HTMLElement>("[data-place]")];
    expect([front, next, later].map(card => card.getAttribute("data-place"))).toEqual(["front", "next", "later"]);
    expect(next.getAttribute("aria-hidden")).toBe("true");
    expect(next.style.getPropertyValue("--tilt")).toBe("");
    expect(screen.queryByRole("button", { name: "Foto berikutnya" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Foto sebelumnya" })).toBeNull();
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(onIndex).toHaveBeenLastCalledWith(3, "key");
    fireEvent.keyDown(region, { key: "ArrowLeft" });
    expect(onIndex).toHaveBeenLastCalledWith(1, "key");
  });

  it("at the end shows its panel in the card's place, with no next button", () => {
    render(<StackDeck items={sampleFeedSemua.slice(0, 2)} index={2} onIndex={() => undefined} onLike={() => undefined} now={now} label="Momen" describe={() => "selesai"} panel={<h2>Kamu sudah lihat semua</h2>} />);
    expect(screen.getByRole("heading", { name: "Kamu sudah lihat semua" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Foto berikutnya" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Foto sebelumnya" })).toBeNull();
  });

  const props = {
    mode: "baru" as const, session: null, sessionTitle: null, items: sampleFeedSemua, next: null, total: 24, startIndex: 2, offset: 0,
    mozaik: true, migrated: true, anyPhotos: true, own: null, eventName: "WAM 2026", nowIso: now.toISOString(), demo: {},
  };

  /** The pill on the front photo (three avatars and the number of reactions): one button. */
  const pillsButton = () => screen.getByRole("button", { name: /reaksi.*Ketuk untuk melihat siapa saja/ });
  /** Its number: the total of reactions. */
  const total = () => pillsButton().querySelector('[class*="sumCount"]')!.textContent;
  const quick = (emoji: string) => within(screen.getByRole("group", { name: "Reaksi cepat" })).getByRole("button", { name: `Reaksi ${emoji}` });
  const mineQuick = (emoji: string) => quick(emoji).getAttribute("aria-pressed") === "true";

  it("has its own dark bar (n02): close at the left, Galeri and Kamera at the right; nothing in the shell's bar, no filter at all", () => {
    const slot = document.createElement("div");
    document.body.append(slot);
    const { container } = render(<ActionsSlotContext.Provider value={slot}><ToastProvider><MomenStack {...props} /></ToastProvider></ActionsSlotContext.Provider>);
    expect(slot.children).toHaveLength(0);
    const bar = container.querySelector('[class*="bar"]')!;
    expect([...bar.querySelectorAll("a")].map(link => [link.getAttribute("aria-label"), link.getAttribute("href")])).toEqual([
      ["Tutup", "/wam2026/momen"], ["Galeri", "/wam2026/momen/galeri"], ["Buat posting", "/wam2026/momen/kamera"],
    ]);
    expect(container.querySelector('[class*="instan"]')).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: /Saring sesi/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Kelompokku|Untuk:/);
    slot.remove();
  });

  it("keeps the stack swipeable by the arrow keys, with no counter of photos on screen and no next button", () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    expect(screen.queryByText(/dari 24 baru/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Foto berikutnya" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("region", { name: "Momen" }), { key: "ArrowRight" });
    // Only the screen reader hears where it is.
    expect(screen.getByText("Foto ke-4 dari 24 foto baru").className).toMatch(/sr/);
    expect(screen.getByRole("group", { name: /^Foto ke-4 dari 24 foto baru/ })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("region", { name: "Momen" }), { key: "ArrowLeft" });
    expect(screen.getByRole("group", { name: /^Foto ke-3 dari 24 foto baru/ })).toBeTruthy();
  });

  it("shows the reactions a photo got as one pill inside it, under the caption, and the cluster of four plus + under the card", () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    const front = screen.getByRole("group", { name: /^Foto ke-3 dari 24 foto baru/ });
    const button = within(front).getByRole("button", { name: "24 reaksi. Ketuk untuk melihat siapa saja" });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(within(button).queryAllByRole("button")).toHaveLength(0);
    expect(total()).toBe("24");
    // Caption first, the pill under it, both in the card's foot.
    const foot = button.parentElement!;
    expect(foot.className).toContain("cardFoot");
    expect(foot.firstElementChild!.textContent).toBe(sampleFeedSemua[2].caption);
    // The server named nobody here: three round emoji stand in for the avatars.
    expect(button.querySelectorAll('[class*="avs"] > *')).toHaveLength(3);
    const cluster = screen.getByRole("group", { name: "Reaksi cepat" });
    expect(within(cluster).getAllByRole("button").map(item => item.getAttribute("aria-label"))).toEqual([...CLUSTER_REACTIONS.slice(0, 2).map(emoji => `Reaksi ${emoji}`), "Pilih reaksi lain", ...CLUSTER_REACTIONS.slice(2).map(emoji => `Reaksi ${emoji}`)]);
    expect(cluster.parentElement!.className).toContain("actions");
  });

  it("the avatars are the people the server named, the viewer first while their reaction is on it (at most three)", () => {
    const people = ["Sari", "Budi", "Citra", "Dewi"].map((name, index) => ({ id: `p${index}`, name, photo: null }));
    const reactions = [{ emoji: HEART, count: 6, mine: true }, { emoji: "🔥", count: 2, mine: false }];
    const items = sampleFeedSemua.map((photo, index) => (index === 2 ? { ...photo, reactions, reactors: people.slice(0, 3) } : photo));
    render(<ToastProvider><MomenStack {...props} items={items} me={{ name: "Rani", photo: null }} /></ToastProvider>);
    const avatars = [...pillsButton().querySelectorAll('[class*="avs"] > *')].map(item => item.textContent);
    expect(avatars).toEqual(["R", "S", "B"]);
    expect(total()).toBe("8");
  });

  it("reacts at once (optimistic) with one of the cluster, the number goes up, and the server is asked", async () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    expect(mineQuick("😂")).toBe(false);
    fireEvent.click(quick("😂"));
    expect(total()).toBe("25");
    expect(mineQuick("😂")).toBe(true);
    expect(mineQuick("🔥")).toBe(false);
    expect(document.body.textContent).toContain("Kamu bereaksi 😂");
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamApi.photoReaction(sampleFeedSemua[2].id), { method: "PUT", json: { emoji: "😂" } }));
  });

  it("a second tap on the same emoji takes the reaction back (DELETE)", async () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    fireEvent.click(quick("😂"));
    fireEvent.click(quick("😂"));
    expect(total()).toBe("24");
    expect(mineQuick("😂")).toBe(false);
    expect(document.body.textContent).toContain("Reaksimu dibatalkan");
    await waitFor(() => expect(request).toHaveBeenLastCalledWith(mainWamApi.photoReaction(sampleFeedSemua[2].id), { method: "DELETE" }));
  });

  it("one reaction per person: another emoji replaces the first (the number does not grow, only one is chosen)", () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    fireEvent.click(quick(HEART));
    expect(total()).toBe("25");
    fireEvent.click(quick("🔥"));
    expect(total()).toBe("25");
    expect(mineQuick("🔥")).toBe(true);
    expect(mineQuick(HEART)).toBe(false);
    expect(screen.getAllByRole("button", { pressed: true }).filter(button => /^Reaksi /.test(button.getAttribute("aria-label") ?? ""))).toHaveLength(1);
  });

  it("a tap on the pills does not react: it opens the list of who reacted with what (tabs Semua and each emoji)", async () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    fireEvent.click(pillsButton());
    const sheet = await screen.findByRole("dialog", { name: "Reaksi · 24" });
    await within(sheet).findByRole("list");
    expect(request).toHaveBeenCalledWith(mainWamApi.photoReaction(sampleFeedSemua[2].id));
    expect(request.mock.calls.filter(call => (call[1] as { method?: string } | undefined)?.method)).toHaveLength(0);
    const tabs = within(sheet).getByRole("group", { name: "Saring reaksi" });
    expect(within(tabs).getAllByRole("button").map(item => item.textContent?.replace(/\s+/g, " ").trim())).toEqual(["Semua 24", "❤️ 12", "🔥 5", "👏 4", "😂 3"]);
    // A row: the name, the department's short form under it, the emoji at the end.
    const first = within(sheet).getAllByRole("listitem")[0];
    expect(first.textContent).toMatch(/^[A-Za-z]+[A-Z]{2,4}/);
    expect(within(tabs).getByRole("button", { name: /^Semua/ }).getAttribute("aria-pressed")).toBe("true");
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(24);
    fireEvent.click(within(tabs).getByRole("button", { name: /😂 3 reaksi/ }));
    const rows = within(sheet).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(row.textContent).toContain("😂");
  });

  it("in the list one's own row says Kamu, and a tap on it takes the reaction back (the row goes, the pills follow)", async () => {
    const items = sampleFeedSemua.map((photo, index) => (index === 2 ? { ...photo, reactions: sampleReactions(24, HEART) } : photo));
    request.mockImplementationOnce(async () => ({ data: { reactors: sampleReactors(sampleReactions(24, HEART)) }, message: "" }));
    render(<ToastProvider><MomenStack {...props} items={items} /></ToastProvider>);
    fireEvent.click(pillsButton());
    const sheet = await screen.findByRole("dialog", { name: "Reaksi · 24" });
    await within(sheet).findByRole("list");
    const mine = within(sheet).getByRole("button", { name: "Hapus reaksimu ❤️" });
    expect(mine.textContent).toContain("Rani · Kamu");
    expect(mine.textContent).toContain("Ketuk untuk menghapus");
    // Another person's row is not a button.
    expect(within(sheet).getAllByRole("button").filter(item => /^Hapus reaksimu/.test(item.getAttribute("aria-label") ?? ""))).toHaveLength(1);
    fireEvent.click(mine);
    expect(within(sheet).queryByRole("button", { name: "Hapus reaksimu ❤️" })).toBeNull();
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(23);
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamApi.photoReaction(sampleFeedSemua[2].id), { method: "DELETE" }));
    // The server's answer (the photo's reactions without the person's) replaces the guess.
    expect(total()).toBe("24");
  });

  it("the list says when it is loading, empty or could not load (and tries again)", async () => {
    request.mockImplementationOnce(async () => { throw new Error("Gagal."); });
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    fireEvent.click(pillsButton());
    const sheet = await screen.findByRole("dialog", { name: "Reaksi" });
    expect(await within(sheet).findByText("Daftar reaksi belum bisa dimuat.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Coba lagi" }));
    await within(sheet).findByRole("list");
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(24);
  });

  it("puts the number back and says so when the server refuses (rollback)", async () => {
    request.mockImplementationOnce(async () => { throw new Error("Gagal."); });
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    fireEvent.click(quick("😂"));
    expect(total()).toBe("25");
    await waitFor(() => expect(total()).toBe("24"));
    expect(mineQuick("😂")).toBe(false);
    expect(screen.getByText("Gagal.")).toBeTruthy();
  });

  it("the cluster's + opens every emoji in one grid (n07), and a pick there reacts and closes it", async () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pilih reaksi lain" }));
    const sheet = screen.getByRole("dialog", { name: "Pilih reaksi" });
    const grid = within(sheet).getByRole("group", { name: "Pilih reaksi" });
    expect(within(grid).getAllByRole("button").length).toBeGreaterThan(CLUSTER_REACTIONS.length);
    fireEvent.click(within(grid).getByRole("button", { name: "Reaksi 🎉" }));
    expect(total()).toBe("25");
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamApi.photoReaction(sampleFeedSemua[2].id), { method: "PUT", json: { emoji: "🎉" } }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pilih reaksi" })).toBeNull());
  });

  it("a double tap on the photo is the red heart, once (a third tap does not take it back)", async () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    const card = screen.getByRole("group", { name: /^Foto ke-3 dari 24 foto baru/ });
    fireEvent.click(card); fireEvent.click(card);
    expect(total()).toBe("25");
    expect(mineQuick(HEART)).toBe(true);
    fireEvent.click(card); fireEvent.click(card);
    expect(total()).toBe("25");
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  });

  it("on one's own photo (it shows once, unseen, in the stack): the pills open the list too, but no quick row, no heart button, the Fotomu pill", async () => {
    const items = sampleFeedSemua.map((photo, index) => (index === 2 ? { ...photo, mine: true, reactions: sampleReactions(7) } : photo));
    render(<ToastProvider><MomenStack {...props} items={items} total={24} startIndex={2} /></ToastProvider>);
    expect(screen.getByText("Fotomu")).toBeTruthy();
    const button = within(screen.getByRole("group", { name: /^Foto ke-3 dari 24 foto baru/ })).getByRole("button", { name: "7 reaksi pada fotomu. Ketuk untuk melihat siapa saja" });
    expect(total()).toBe("7");
    expect(screen.queryByRole("group", { name: "Reaksi cepat" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Reaksi / })).toBeNull();
    expect(screen.queryByRole("button", { name: /Suka/ })).toBeNull();
    fireEvent.click(button);
    expect(await screen.findByRole("dialog", { name: /^Reaksi/ })).toBeTruthy();
    expect(request.mock.calls.filter(call => (call[1] as { method?: string } | undefined)?.method)).toHaveLength(0);
    expect(screen.queryByText("Sudah kamu lihat")).toBeNull();
    cleanup();
    render(<ToastProvider><MomenStack {...props} items={items} total={24} startIndex={1} /></ToastProvider>);
    expect(screen.getByRole("group", { name: /^Foto ke-2 dari 24 foto baru/ })).toBeTruthy();
    expect(screen.queryByText("Fotomu")).toBeNull();
  });

  it("a photo nobody reacted to has no pills, and one's own keeps the same height of row under it (the card does not jump)", () => {
    const items = sampleFeedSemua.map((photo, index) => (index === 2 ? { ...photo, mine: true, reactions: [] } : photo));
    const { container } = render(<ToastProvider><MomenStack {...props} items={items} total={24} startIndex={2} /></ToastProvider>);
    expect(screen.queryByRole("button", { name: /Ketuk untuk melihat siapa saja/ })).toBeNull();
    expect(container.querySelector('[class*="actions"]')).toBeTruthy();
  });

  it("under the card: avatar, Nama · KELOMPOK and Tempat · HH.MM; without kelompok or place only what is known", () => {
    const items = sampleFeedSemua.map((photo, index) => (index === 2 ? { ...photo, owner: { ...photo.owner, group: "OPUS" }, place: "Stasiun Contoh" } : photo));
    const { container, unmount } = render(<ToastProvider><MomenStack {...props} items={items} /></ToastProvider>);
    const byline = () => container.querySelector('[class*="byline"]')!;
    expect(byline().querySelector('[class*="bylineName"]')!.textContent).toBe("Dimas · OPUS");
    expect(byline().querySelector('[class*="bylineMeta"]')!.textContent).toBe("Stasiun Contoh · 10.02");
    expect(container.querySelector("svg.lucide-lock")).toBeNull();
    unmount();
    const bare = sampleFeedSemua.map(photo => ({ ...photo, owner: { ...photo.owner, group: null }, place: null }));
    const { container: plain } = render(<ToastProvider><MomenStack {...props} items={bare} /></ToastProvider>);
    expect(plain.querySelector('[class*="bylineName"]')!.textContent).toBe("Dimas");
    expect(plain.querySelector('[class*="bylineMeta"]')!.textContent).toBe("10.02");
  });

  it("the options (…) sit on the photo, and reporting is still there for another person's photo", () => {
    render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    const front = screen.getByRole("group", { name: /^Foto ke-3 dari 24 foto baru/ });
    fireEvent.click(within(front).getByRole("button", { name: "Pilihan foto" }));
    expect(screen.getByText("Laporkan foto")).toBeTruthy();
  });

  it("with no photo at all invites the first one, with a camera button", () => {
    render(<ToastProvider><MomenStack {...props} items={[]} total={0} anyPhotos={false} startIndex={0} /></ToastProvider>);
    expect(screen.getByText("Belum ada foto")).toBeTruthy();
    expect(screen.getByText("Jadilah yang pertama memotret WAM 2026.")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Buat posting" })[0].getAttribute("href")).toBe("/wam2026/momen/kamera");
  });

  it("says there is nothing new when every photo was seen: an invitation to the camera only (no Galeri, and the Mozaik is not repeated here: owner 25 Nov)", () => {
    render(<ToastProvider><MomenStack {...props} items={sampleFeedSemua.slice(0, 5)} startIndex={5} total={5} /></ToastProvider>);
    expect(screen.getByRole("heading", { name: "Kamu sudah lihat semua" })).toBeTruthy();
    expect(screen.getByText("Foto baru dari rekan muncul di sini.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka Timeline" }).getAttribute("href")).toBe("/wam2026/momen");
    expect(screen.queryByRole("link", { name: "Buka Galeri" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Lihat Mozaik" })).toBeNull();
    expect(screen.getAllByRole("link", { name: "Buat posting" }).some(link => link.getAttribute("href") === "/wam2026/momen/kamera")).toBe(true);
  });

  it("the comment field under the cluster (Tulis komentar untuk <nama>) and the count beside it both open the shared CommentsSheet", async () => {
    render(<ToastProvider><MomenStack {...props} startIndex={0} /></ToastProvider>);
    const first = sampleFeedSemua[0];
    const front = screen.getByRole("group", { name: /^Foto ke-1 dari 24 foto baru/ });
    if (first.caption) expect(within(front).getByText(first.caption)).toBeTruthy();
    expect(within(front).queryByRole("button", { name: /komentar/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: `Tulis komentar untuk ${first.owner.name}` }));
    expect(screen.getByRole("dialog", { name: "Komentar" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Komentar" }), { key: "Escape" });
    cleanup();
    render(<ToastProvider><MomenStack {...props} startIndex={0} /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: /^\d+ komentar$/ }));
    expect(screen.getByRole("dialog", { name: "Komentar" })).toBeTruthy();
  });

  it("Instan has reactions and nothing else: no status, no comments, and its camera sends an Instan", () => {
    const { container } = render(<ToastProvider><MomenStack {...props} instan /></ToastProvider>);
    expect(screen.getByRole("region", { name: "Instan" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Reaksi cepat" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /komentar/i })).toBeNull();
    expect(container.querySelector('a[href$="/momen/kamera?ke=instan"]')).toBeTruthy();
    cleanup();
    const post = render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    expect(post.container.querySelector('a[href*="ke=instan"]')).toBeNull();
    expect(screen.getAllByRole("button", { name: /komentar/i }).length).toBeGreaterThan(0);
  });

  it("a photo the server still sends as seen is not in the stack (an older database), and the start follows the photos left", () => {
    const items = sampleFeedSemua.map((photo, index) => (index === 1 ? { ...photo, seen: true } : photo));
    render(<ToastProvider><MomenStack {...props} items={items} total={23} startIndex={2} /></ToastProvider>);
    // Photo 2 left, so what was third is second now: "2 dari 23 baru".
    expect(screen.getByRole("group", { name: /^Foto ke-2 dari 23 foto baru/ })).toBeTruthy();
    expect(screen.queryByText("Sudah dilihat")).toBeNull();
  });

  it("opened at one photo (a toast, a note) it may show a photo seen before, marked \"Sudah dilihat\", without putting it in the regular stack", () => {
    const items = sampleFeedSemua.map((photo, index) => (index === 2 ? { ...photo, seen: true } : photo));
    render(<ToastProvider><MomenStack {...props} mode="galeri" items={items} total={24} startIndex={2} /></ToastProvider>);
    expect(screen.getByText("Sudah dilihat")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("region", { name: "Momen" }), { key: "ArrowRight" });
    expect(screen.queryByText("Sudah dilihat")).toBeNull();
  });

  it("the comment count is a 58 wide button with the icon and the number only; no inline input on the screen", () => {
    const { container } = render(<ToastProvider><MomenStack {...props} /></ToastProvider>);
    expect(container.querySelector("textarea, input[type=text], input:not([type])")).toBeNull();
    const count = screen.getByRole("button", { name: /^\d+ komentar$/ });
    expect(count.textContent).toMatch(/^\d+$/);
    expect(count.querySelector("svg")).toBeTruthy();
  });
});

describe("the Instan layout (FigCraft n02, locked 23 Dec 2026)", () => {
  const css = readFileSync(join(process.cwd(), "src/components/main-wam/momen/momen.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  it("the deck is a flex item that takes what is left, up to a 5:6 card with room above it for the photo peeking behind", () => {
    expect(css).not.toMatch(/--mw-reserve|100dvh/);
    expect(css).toMatch(/\.deck \{[^}]*flex: 1 1 0;[^}]*max-height: var\(--mw-deck-max\)/);
    expect(css).toMatch(/--mw-deck-max: calc\([^;]*\* 1\.2/);
    expect(css).toMatch(/\.stage \{[^}]*justify-content: center/);
    expect(css).toMatch(/\.pile \{[^}]*height: calc\(var\(--w\) \* 1\.2\)/);
    expect(css).toMatch(/\.pile \{[^}]*margin: var\(--mw-space-24\) 0 0 calc\(\(100cqw - var\(--w\)\) \/ 2\)/);
    expect(css).toMatch(/\.deck\[data-panel\] \.pile \{ --w: 100cqw;/);
  });
  it("the card is rounded 64 with no frame; the next one peeks at the top, smaller and dimmed; the front one is straight", () => {
    expect(css).toMatch(/\.card \{[^}]*border-radius: 64px;/);
    expect(css).not.toMatch(/\.card \{[^}]*border: 6px/);
    expect(css).toMatch(/\.card\[data-place="next"\] \{[^}]*translateY\(calc\(-1 \* var\(--mw-space-24\)\)\) scale\(0\.84\);[^}]*filter: brightness/);
    expect(css).not.toMatch(/\.card\[data-place="front"\] \{ transform: rotate/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*\.card \{ transition: none; \}/);
  });
  it("the caption wraps (never cut) on a dark gradient at the bottom of the card; the comment field is a 48 high pill", () => {
    expect(css).toMatch(/\.cardFoot \{[^}]*bottom: 0;[^}]*linear-gradient/);
    expect(css).toMatch(/\.cardCaption \{[^}]*text-align: center;[^}]*overflow-wrap: anywhere/);
    expect(css).not.toMatch(/line-clamp|text-overflow|ellipsis/);
    expect(css).toMatch(/\.commentField \{[^}]*min-height: 48px;[^}]*border: 1px solid[^}]*border-radius: var\(--mw-radius-full\)/);
    expect(css).toMatch(/\.commentCount \{[^}]*width: 58px;[^}]*min-height: 48px/);
    expect(css).toMatch(/\.instan \{[^}]*--ins-bg: #1c1512/);
  });
  it("the stack draws its cards, the owner, the cluster and the comment row inside one stage", () => {
    const { container } = render(<ToastProvider><MomenStack {...{
      mode: "baru" as const, session: null, sessionTitle: null, items: sampleFeedSemua, next: null, total: 24, startIndex: 2, offset: 0,
      mozaik: true, migrated: true, anyPhotos: true, own: null,
      eventName: "WAM 2026", nowIso: now.toISOString(), demo: {},
    }} /></ToastProvider>);
    const stage = container.querySelector('[class*="stage"]')!;
    expect(stage.querySelector('[role="region"]')).toBeTruthy();
    expect(stage.querySelector('[class*="byline"]')).toBeTruthy();
    expect(stage.querySelector('[class*="actions"]')).toBeTruthy();
    expect(stage.querySelector('[class*="commentRow"]')).toBeTruthy();
  });
});

describe("M04 Laporkan foto", () => {
  it("asks for a reason, and a note for Lainnya, then sends", async () => {
    const onSubmit = vi.fn(async () => undefined);
    render(<ReportSheet open onClose={() => undefined} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Kirim laporan" }));
    expect(screen.getByText("Pilih satu alasan.")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Lainnya" }));
    fireEvent.click(screen.getByRole("button", { name: "Kirim laporan" }));
    expect(screen.getByText("Tulis catatan untuk alasan Lainnya.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Saya ada di foto ini dan tidak setuju" }));
    fireEvent.click(screen.getByRole("button", { name: "Kirim laporan" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ reason: "tidak_setuju", note: "" }));
  });
});

describe("the camera", () => {
  const camera = (demo: Parameters<typeof CameraScreen>[0]["demo"]) => <ToastProvider><CameraScreen sessions={sampleSessions} nowIso="2027-01-05T15:20:00+07:00"
    absen migrated initialSession={null} demo={demo} /></ToastProvider>;

  it("has no session chip and no sheet to choose a session; the shutter says the photo goes to everyone (the tag stays behind the scenes)", () => {
    render(camera({ phase: "kamera", live: "contoh" }));
    expect(screen.getByRole("button", { name: "Ambil foto, langsung terkirim ke semua peserta" })).toBeTruthy();
    expect(screen.queryByText("Team building")).toBeNull();
    expect(screen.queryByRole("button", { name: /Sesi|Hapus tag sesi|Untuk:/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Sesi:|Kelompokku|Untuk:|Tag sesi/);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps only the Foto|Teks mode switch above and shutter/flip/gallery under the viewfinder: Sign and Warna moved to the editor", () => {
    const { container } = render(camera({ phase: "kamera", live: "contoh" }));
    const modeSwitch = screen.getByRole("radiogroup", { name: "Jenis posting" });
    expect(within(modeSwitch).getAllByRole("radio").map(r => r.textContent)).toEqual(["Foto", "Teks"]);
    expect(container.querySelector("svg[data-sign]")).toBeNull();
    expect((container.querySelector("[role=img]") as HTMLElement).style.filter).toBe("");
    expect(screen.getByRole("button", { name: "Pilih dari galeri" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Balik kamera" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ambil foto/ })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Periksa fotomu" })).toBeNull();
  });

  it("without permission: the shutter waits, the gallery still works, Izinkan asks again (U05)", () => {
    render(camera({ phase: "kamera", live: "ditolak" }));
    expect(screen.getByRole("heading", { name: "Kamera belum diizinkan" })).toBeTruthy();
    expect((screen.getByRole("button", { name: /Ambil foto/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Pilih dari galeri" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Izinkan" })).toBeTruthy();
  });

  it("asks first, with the reasons, before the browser does (O04)", () => {
    render(camera({ phase: "izin" }));
    expect(screen.getByRole("heading", { name: "Izinkan kamera" })).toBeTruthy();
    expect(screen.getByText("Scan QR absen")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nanti" })).toBeTruthy();
  });
});

describe("fixes after the audit", () => {
  it("T-M02: the stack filtered to a session without photos offers every session too", () => {
    render(<ToastProvider><MomenStack mode="sesi" session={sampleSessionIds.bns} sessionTitle="Batu Night Spectacular" items={[]} next={null} total={0} startIndex={0} offset={0}
      mozaik migrated anyPhotos={false} own={null} eventName="WAM 2026" nowIso={now.toISOString()} demo={{}} /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Semua sesi" }));
    expect(replace).toHaveBeenCalledWith("/wam2026/momen", { scroll: false });
  });

  it("M3: Hapus foto of a nominated photo (409) closes the dialog and says why", async () => {
    request.mockImplementationOnce(async () => { throw Object.assign(new Error("Foto ini masuk nominasi Awarding, jadi tidak bisa dihapus."), { name: "PraWamApiError", status: 409 }); });
    const mine = { ...sampleFeedSemua[0], mine: true };
    render(<ToastProvider><Mosaic initial={sampleMosaic()} mark={false} title="Mozaik WAM 2026" demo={false} own={[mine]} ownTotal={1} /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: /^Fotomu/ }));
    fireEvent.click(screen.getByRole("button", { name: "Hapus foto" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hapus foto" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamApi.photo(mine.id), { method: "DELETE" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(screen.getByText("Gagal.")).toBeTruthy();
  });

  it("L5: a large photo whose short-lived address ran out is fetched once more through the server", () => {
    const photo = { ...sampleFeedSemua[0], src: { kecil: "https://r2.example/a-kecil.jpg?sig=1", besar: "https://r2.example/a.jpg?sig=1" } };
    render(<StackDeck items={[photo, ...sampleFeedSemua.slice(1)]} index={0} onIndex={() => undefined} onLike={() => undefined} now={now} label="Momen" describe={() => ""} />);
    const front = document.querySelector<HTMLElement>('[data-place="front"]')!;
    const big = () => front.querySelector<HTMLImageElement>("img[data-loaded]")!;
    const small = () => front.querySelector<HTMLImageElement>("img:not([data-loaded])")!;
    expect(big().getAttribute("src")).toBe(photo.src.besar);
    fireEvent.error(big());
    expect(big().getAttribute("src")).toBe(mainWamApi.photoFile(photo.id, "besar"));
    // A second error stays (hidden or deleted meanwhile): no loop.
    fireEvent.error(big());
    expect(big().getAttribute("src")).toBe(mainWamApi.photoFile(photo.id, "besar"));
    fireEvent.error(small());
    expect(small().getAttribute("src")).toBe(mainWamApi.photoFile(photo.id, "kecil"));
  });

  it("T-M04: the zoomed canvas is a named region the keyboard can reach and scroll", () => {
    const { rerender } = render(<MosaicCanvas manifest={sampleMosaic()} mark={false} zoom={1} onZoom={() => undefined} focus={null} label="Mozaik" />);
    const region = screen.getByRole("region", { name: "Kanvas mozaik" });
    // Always reachable (the keyboard zooms with + and −); the zoom button shows only once zoomed in.
    expect(region.getAttribute("tabindex")).toBe("0");
    expect(screen.queryByRole("button", { name: "Perkecil" })).toBeNull();
    rerender(<MosaicCanvas manifest={sampleMosaic()} mark={false} zoom={2} onZoom={() => undefined} focus={null} label="Mozaik" />);
    expect(screen.getByRole("region", { name: "Kanvas mozaik" }).getAttribute("tabindex")).toBe("0");
  });

  it("T-M05: while Momen loads, the Foto button holds its place beside the title", () => {
    const slot = document.createElement("div");
    document.body.append(slot);
    render(<ActionsSlotContext.Provider value={slot}><StackSkeleton /></ActionsSlotContext.Provider>);
    expect(slot.querySelectorAll("[aria-hidden] > *")).toHaveLength(1);
    slot.remove();
  });

  it("M06: the progress is a gold bar whose value is spoken", () => {
    render(<ToastProvider><Mosaic initial={sampleMosaic()} mark={false} title="Mozaik WAM 2026" demo /></ToastProvider>);
    const bar = screen.getByRole("progressbar"); expect(bar.getAttribute("aria-valuetext")).toMatch(/%$/);
  });
});

describe("the Mozaik", () => {
  it("marks one's own photos with numbers and where they are", () => {
    render(<ToastProvider><Mosaic initial={sampleMosaic()} mark={false} title="Mozaik WAM 2026" demo /></ToastProvider>);
    expect(screen.getByText("4 fotomu ada di mozaik")).toBeTruthy();
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe("Mozaik WAM 2026, 1.048 dari 2.016 foto");
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByRole("list", { name: "Fotomu di mozaik" }).querySelectorAll("li")).toHaveLength(4);
    // "Lihat foto" opens the viewer in place (no address to a gallery or the stack).
    expect(screen.queryByRole("link", { name: "Lihat foto" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Lihat foto" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(window.location.search).toBe("?tandai=1");
  });
});

describe("the Mozaik canvas draws the prototype's grid", () => {
  type Rect = { alpha: number };
  function record() {
    const fills: Rect[] = [], strokes: number[] = [];
    const context = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
      get: (target, key: string) => key === "fillRect" ? () => fills.push({ alpha: target.globalAlpha as number })
        : key === "strokeRect" ? () => strokes.push(1) : key in target ? target[key] : () => undefined,
      set: (target, key: string, value) => { target[key] = value; return true; },
    });
    HTMLCanvasElement.prototype.getContext = (() => context) as never;
    return { fills, strokes };
  }
  const sized = () => {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 340 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 245 });
  };
  afterEach(() => { HTMLCanvasElement.prototype.getContext = (() => null) as never; delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth; delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight; });

  it("with no photo at all, every letter cell is still drawn (full alpha) over a fainter grid, and nothing is ringed", async () => {
    sized();
    const manifest = sampleMosaic(0, 0);
    const letters = [...manifest.cells].filter(cell => cell !== ".").length;
    const { fills, strokes } = record();
    render(<MosaicCanvas manifest={manifest} mark={false} zoom={1} onZoom={() => undefined} focus={null} label="Mozaik" />);
    await waitFor(() => expect(fills.length).toBe(manifest.columns * manifest.rows));
    expect(fills.filter(fill => fill.alpha === 1)).toHaveLength(letters);
    expect(fills.filter(fill => fill.alpha < 1)).toHaveLength(manifest.columns * manifest.rows - letters);
    expect(strokes).toHaveLength(0);
  });

  it("draws every photo from its sheet in its own colours, with only a little shade in the letters and light around them", async () => {
    sized();
    const drawn: unknown[][] = [], light: { alpha: number; fill: unknown }[] = [];
    const context = new Proxy({ globalAlpha: 1, globalCompositeOperation: "source-over" } as Record<string, unknown>, {
      get: (target, key: string) => key === "drawImage" ? (...args: unknown[]) => drawn.push([target.globalAlpha, target.globalCompositeOperation, ...args])
        : key === "fillRect" ? () => { if (target.globalAlpha !== 1 && target.globalAlpha !== 0.3 || target.fillStyle === "#FFF6EA") light.push({ alpha: target.globalAlpha as number, fill: target.fillStyle }); }
        : key in target ? target[key] : () => undefined,
      set: (target, key: string, value) => { target[key] = value; return true; },
    });
    HTMLCanvasElement.prototype.getContext = (() => context) as never;
    vi.stubGlobal("Image", class { complete = true; naturalWidth = 640; naturalHeight = 640; src = ""; decoding = ""; onload = null; });
    const sample = sampleMosaic(0.45, 0);
    const letter = (cell: number) => sample.cells[cell] !== ".";
    // Dark photos in the letters and light ones around them need no help; every third is a middling one.
    const manifest = { ...sample, tiles: sample.tiles.map((tile, seq) => ({ ...tile, src: null, seq, lum: seq % 3 ? (letter(tile.cell) ? 30 : 230) : 128 })), sheets: Array.from({ length: 10 }, (_, sheet) => `/lembar/${sheet}`) };
    const middling = manifest.tiles.filter(tile => tile.lum === 128);
    render(<MosaicCanvas manifest={manifest} mark={false} zoom={1} onZoom={() => undefined} focus={null} label="Mozaik" />);
    await waitFor(() => expect(drawn).toHaveLength(manifest.tiles.length));
    vi.unstubAllGlobals();
    expect(drawn.every(([alpha, mode]) => alpha === 1 && mode === "source-over")).toBe(true);
    // Photo 137 is on sheet 1, fourth row, eighth place.
    expect(drawn.filter(call => (call[2] as { src: string }).src === "/lembar/1" && call[3] === 7 * 64 && call[4] === 3 * 64 && call[5] === 64)).toHaveLength(1);
    expect(light.filter(item => item.fill === "#140A06" && item.alpha === 0.25)).toHaveLength(middling.filter(tile => letter(tile.cell)).length);
    expect(light.filter(item => item.fill === "#FFF6EA" && item.alpha === 0.4)).toHaveLength(middling.filter(tile => !letter(tile.cell)).length);
    expect(light).toHaveLength(middling.length);
  });

  it("zoomed in, fetches only the photos on the screen sharp, once it stands still", async () => {
    sized();
    record();
    const asked: string[] = [];
    vi.stubGlobal("Image", class { complete = false; naturalWidth = 0; naturalHeight = 0; decoding = ""; onload = null; set src(value: string) { asked.push(value); } });
    const sample = sampleMosaic(1, 0);
    const manifest = { ...sample, tiles: sample.tiles.map((tile, seq) => ({ ...tile, src: null, seq, other: seq % 2 === 0 })), sheets: [] };
    const canvas = (zoom: number) => <MosaicCanvas manifest={manifest} mark={false} zoom={zoom} onZoom={() => undefined} focus={null} label="Mozaik" />;
    const { rerender } = render(canvas(1));
    await new Promise(done => setTimeout(done, 200));
    expect(asked).toHaveLength(0);
    // 16 times: some four by three photos on the screen, at 1 device px per px still small enough for the light copy.
    rerender(canvas(16));
    await waitFor(() => expect(asked.length).toBeGreaterThan(0));
    vi.unstubAllGlobals();
    expect(asked.length).toBeLessThan(25);
    expect(asked.every(src => src.includes("ukuran=kecil"))).toBe(true);
    expect(asked.some(src => src.includes("/mozaik/foto/")) && asked.some(src => src.includes("/momen/"))).toBe(true);
  });

  it("Tandai fotoku rings each of one's own cells and does not dim the rest", async () => {
    sized();
    const manifest = sampleMosaic(0.52, 4);
    const { fills, strokes } = record();
    render(<MosaicCanvas manifest={manifest} mark zoom={1} onZoom={() => undefined} focus={null} label="Mozaik" />);
    await waitFor(() => expect(strokes).toHaveLength(manifest.mine));
    expect(manifest.mine).toBe(4);
    expect(fills.some(fill => fill.alpha === 0.4)).toBe(false);
  });
});
