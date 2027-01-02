// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fieldAttention, fieldBoardSample } from "@/app/dev-preview/wam2026/panitia/sample";
import { ToastProvider } from "@/components/main-wam/ui";
import { mainWamApi, mainWamPath } from "@/lib/routes";

/* The hub behind the fifth tab: what a Navigator WAM sees and presses, and what only Monitoring adds. Sample data. */

const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/main-wam/peserta/request", async original => ({ ...(await original<object>()), mwRequest: request }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: () => undefined }), usePathname: () => "/wam2026/kelola" }));
const { FieldHub } = await import("./FieldHub");

const board = fieldBoardSample();
const draw = (props: Partial<Parameters<typeof FieldHub>[0]> = {}) => render(<ToastProvider><FieldHub view="lapangan" initial={board} {...props} /></ToastProvider>);
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { request.mockReset(); request.mockResolvedValue({ data: board, message: "" }); });
afterEach(cleanup);

describe("Lapangan", () => {
  it("leads with the open game, then the activities in the order of the Agenda and the other tools under them; no tool of the panitia", () => {
    draw({ initial: { ...board, items: board.items.map(item => ({ ...item, opener: undefined })) } });
    const headings = screen.getAllByRole("heading", { level: 2 }).map(node => node.textContent);
    expect(headings).toEqual(["Sekarang", "Menu", "Lainnya"]);
    const tiles = (name: string) => within(screen.getByRole("navigation", { name })).getAllByRole("link").map(link => link.textContent);
    expect(tiles("Menu")).toEqual(["Games on Board", "Karaoke", "AI Lab", "BNS Bingo", "Gelanggang Nusantara", "Time Bank Race"]);
    expect(tiles("Lainnya")).toEqual(["Vote", "2Foto misi, 2 menunggu", "Unggah ke Galeri", "3Moderasi, 3 menunggu"]);
    expect(screen.getByRole("link", { name: /^Moderasi\s*, 3 menunggu$/ }).getAttribute("href")).toBe(mainWamPath.moderation());
    expect(screen.getByRole("link", { name: /^Games on Board: / }).getAttribute("href")).toBe(mainWamPath.gameControl("gts"));
    for (const name of ["Klasemen", "Pengumuman", "Rundown live", "Kelompok", "Lihat live"]) expect(screen.queryByRole("link", { name })).toBeNull();
    expect(screen.queryByText(/Dibuka Dimas/)).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("asks before closing, sends it to the game's own control and reads the board again", async () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Tutup game" }));
    const dialog = screen.getByRole("alertdialog");
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tutup game" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request.mock.calls[0]).toEqual([mainWamApi.gtsControl, { method: "PUT", json: { id: board.items[0].key.split(":")[1], action: "tutup" } }]);
    expect(request.mock.calls[1][0]).toBe(mainWamApi.fieldBoard(true));
  });

  it("gives more time at once, without a question", async () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: /^Tambah \d+ menit$/ }));
    await waitFor(() => expect(request.mock.calls[0][1].json.action).toBe("tambah"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("closes AI Lab's uploads from its card, after a question", async () => {
    draw();
    const card = screen.getByRole("region", { name: "AI Lab" });
    expect(within(card).getByRole("link", { name: "AI Lab" }).getAttribute("href")).toBe(mainWamPath.gameControl("ai-lab"));
    fireEvent.click(within(card).getByRole("button", { name: "Tutup unggahan" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Tutup unggahan" }));
    await waitFor(() => expect(request.mock.calls[0]).toEqual([mainWamApi.labControl, { method: "POST", json: { now: "tutup" } }]));
  });

  it("says plainly when nothing is on and nothing waits", () => {
    draw({ initial: fieldBoardSample(true) });
    expect(screen.getByText("Belum ada game yang berjalan.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /menunggu/ })).toBeNull();
  });

  it("in mode demo's sample shows no button that would not be saved", () => {
    draw({ initial: { ...board, sample: true } });
    expect(screen.queryByRole("button", { name: "Tutup game" })).toBeNull();
  });
});

describe("Monitoring", () => {
  it("adds who opened the game, the panitia's own tools and the ranking switch", () => {
    draw({ view: "monitoring", attention: fieldAttention, rankingOpen: false });
    expect(screen.getByText("Dibuka Dimas, jam 10.10")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Klasemen" }).getAttribute("href")).toBe("/wam2026/klasemen");
    expect(screen.getByRole("link", { name: /Pengumuman/ }).getAttribute("href")).toBe(mainWamPath.announce);
    expect(screen.getByRole("link", { name: "Lihat live" }).getAttribute("href")).toBe(mainWamPath.liveManage);
    expect(screen.getAllByRole("switch").length).toBeGreaterThan(0);
  });

  it("has no Klasemen for an intern on Panitia WAM, whom that page sends away", () => {
    draw({ view: "monitoring", standings: false });
    expect(screen.queryByRole("link", { name: "Klasemen" })).toBeNull();
    expect(screen.getByRole("link", { name: "Kelompok" })).toBeTruthy();
  });

  it("says when the opener was not recorded (before the migration)", () => {
    draw({ view: "monitoring", initial: { ...board, items: board.items.map((item, index) => (index ? item : { ...item, opener: { name: null, at: null } })) } });
    expect(screen.getByText("Pembuka tidak tercatat")).toBeTruthy();
  });
});
