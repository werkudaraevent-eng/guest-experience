import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { setActiveLang } from "@/lib/main-wam/i18n";
import { sampleRoommate } from "@/lib/main-wam/sample-roommate";
import { sampleTokoh } from "@/lib/main-wam/sample-tokoh";
import { mainWamApi } from "@/lib/routes";
import { TokohScreen } from "./TokohScreen";

/* Kartu tokoh: one's own card first, the cards with MBTI and team role, the search and the filter, and a profile opened from a card. */

const request = vi.hoisted(() => ({ mwRequest: vi.fn() }));
vi.mock("../request", async () => ({ ...(await vi.importActual<typeof import("../request")>("../request")), mwRequest: request.mwRequest }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/tokoh" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("@/components/pra-wam/colleagues/CardImage", () => ({ CardImage: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} /> }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => request.mwRequest.mockReset());
afterEach(() => { cleanup(); setActiveLang("id"); });

const entries = sampleTokoh();
const tiles = () => screen.getAllByRole("listitem").map(item => item.textContent);

it("shows my card first, on its own, then everyone else's with MBTI and team role, and leaves out what someone does not have", () => {
  render(<TokohScreen entries={entries} />);
  const mine = within(screen.getByRole("region", { name: "Kartumu" })).getByRole("button");
  expect(mine.textContent).toBe("RaniMarie Curie · RareENFP · Penyusun strategi");
  expect(screen.getByRole("status").textContent).toBe("5 kartu");
  expect(tiles()).toHaveLength(5);
  expect(mine.compareDocumentPosition(screen.getByRole("list")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(tiles()[2]).toBe("FajarFreddie Mercury · LegendaryTeliti soal detail");
  expect(tiles()[3]).toBe("BimaAda Lovelace · CommonESTP");
});

it("opens my own profile from my card, as colleagues see it", async () => {
  const me = entries[0];
  request.mwRequest.mockResolvedValue({ data: { view: { ...sampleRoommate(me), habits: [], mbti: me.mbti, card: me.card } }, message: "" });
  render(<TokohScreen entries={entries} />);
  fireEvent.click(within(screen.getByRole("region", { name: "Kartumu" })).getByRole("button"));
  expect(await within(screen.getByRole("dialog", { name: "Profilmu" })).findByRole("img", { name: /Marie Curie/ })).toBeTruthy();
  expect(request.mwRequest).toHaveBeenCalledWith(mainWamApi.colleague(me.id));
});

it("without a card of my own there is no Kartumu, and with only mine no empty list of others", () => {
  const { unmount } = render(<TokohScreen entries={entries.slice(1)} />);
  expect(screen.queryByRole("region", { name: "Kartumu" })).toBeNull();
  expect(tiles()).toHaveLength(5);
  unmount();
  render(<TokohScreen entries={entries.slice(0, 1)} />);
  expect(screen.getByRole("region", { name: "Kartumu" })).toBeTruthy();
  expect(screen.queryByText("Kartu teman")).toBeNull();
  expect(screen.queryByText("Tidak ada kartu yang cocok")).toBeNull();
});

it("searches and filters all cards in one list, mine marked, and says when nothing matches", () => {
  render(<TokohScreen entries={entries} />);
  fireEvent.click(screen.getByRole("button", { name: "Ahli Siasat (2)" }));
  expect(screen.getByRole("status").textContent).toBe("2 dari 6 kartu");
  expect(screen.queryByRole("region", { name: "Kartumu" })).toBeNull();
  expect(tiles()[0]).toBe("Rani (kamu)Marie Curie · RareENFP · Penyusun strategi");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "bima" } });
  expect(tiles()).toHaveLength(1);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tidak ada" } });
  expect(screen.getByText("Tidak ada kartu yang cocok")).toBeTruthy();
});

it("opens a profile from a card: MBTI, team role, the card and the answers; asked once", async () => {
  const sari = entries[1];
  request.mwRequest.mockResolvedValue({ data: { view: { ...sampleRoommate(sari), habits: [], mbti: sari.mbti, card: sari.card } }, message: "" });
  render(<TokohScreen entries={entries} />);
  fireEvent.click(screen.getByRole("button", { name: /^Sari/ }));
  const dialog = screen.getByRole("dialog", { name: "Profil teman" });
  expect(await within(dialog).findByText("Kenalan")).toBeTruthy();
  expect(within(dialog).queryByText("Berbagi kamar")).toBeNull();
  expect(within(dialog).getByText("MBTI ISTJ")).toBeTruthy();
  expect(within(dialog).getByText("Pencetus ide")).toBeTruthy();
  expect(await within(dialog).findByRole("img", { name: /Edmund Hillary/ })).toBeTruthy();
  expect(request.mwRequest).toHaveBeenCalledWith(mainWamApi.colleague(sari.id));
  fireEvent.click(screen.getByRole("button", { name: /^Tutup/ }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: /^Sari/ }));
  expect(await screen.findByText("Kenalan")).toBeTruthy();
  expect(request.mwRequest).toHaveBeenCalledTimes(1);
});

it("says so when there are no cards yet", () => {
  render(<TokohScreen entries={[]} />);
  expect(screen.getByText("Belum ada kartu tokoh")).toBeTruthy();
});
