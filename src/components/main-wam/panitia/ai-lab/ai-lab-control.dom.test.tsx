// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { labControlSample } from "@/app/dev-preview/wam2026/panitia/sample";
import { ToastProvider } from "@/components/main-wam/ui";
import { mainWamApi, mainWamPath } from "@/lib/routes";

/* Kendali AI Lab on the phone of an intern or the panitia. Sample data. */

const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/main-wam/peserta/request", async original => ({ ...(await original<object>()), mwRequest: request }));
const { AiLabControlScreen } = await import("./AiLabControlScreen");
const draw = (...sample: Parameters<typeof labControlSample>) => render(<ToastProvider><AiLabControlScreen initial={labControlSample(...sample)} /></ToastProvider>);
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { request.mockReset(); });
afterEach(cleanup);

describe("Kendali AI Lab", () => {
  it("lists every kelompok's files to download and leads to the jury's vote", () => {
    draw("buka");
    expect(screen.getByText("2 dari 6 kelompok sudah mengunggah")).toBeTruthy();
    const { board, vote } = labControlSample("buka");
    expect(screen.getByRole("link", { name: "Unduh Presentasi.pptx" }).getAttribute("href")).toBe(mainWamApi.labControlFile(board.groups[0].id, "f1"));
    expect(screen.getAllByText("Belum ada file")).toHaveLength(4);
    expect(screen.getByRole("link", { name: /^AI Lab/ }).getAttribute("href")).toBe(mainWamPath.voteControl(vote!.id));
    expect(screen.queryByText("Masih dirahasiakan dari peserta")).toBeNull();
  });

  it("closes only after a question, then opens again at once", async () => {
    request.mockResolvedValueOnce({ data: labControlSample("tutup"), message: "" }).mockResolvedValueOnce({ data: labControlSample("buka"), message: "" });
    draw("buka");
    fireEvent.click(screen.getByRole("button", { name: "Tutup unggahan" }));
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Tutup unggahan" }));
    fireEvent.click(await screen.findByRole("button", { name: "Buka lagi" }));
    await waitFor(() => expect(request.mock.calls.map(call => call[1].json)).toEqual([{ now: "tutup" }, { now: "buka" }]));
  });

  it("warns while the spill is closed", () => {
    draw("belum", true);
    expect(screen.getByText("Masih dirahasiakan dari peserta")).toBeTruthy();
  });
});
