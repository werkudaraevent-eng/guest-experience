// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/main-wam/ui";
import { sampleRecapBoard, sampleRecapView } from "@/lib/main-wam/rekap-sample";

/* Hasil dan rekap (panitia) and the recap on a participant's phone, with sample data. */

const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/main-wam/peserta/request", async original => ({ ...(await original<object>()), mwRequest: request }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: () => undefined }), usePathname: () => "/wam2026/kelola/game/bingo/hasil" }));
const { RecapControlScreen } = await import("./RecapControlScreen");
const { RecapScreen } = await import("./RecapScreen");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => request.mockReset());
afterEach(cleanup);
const draw = (state: Parameters<typeof sampleRecapBoard>[1]) => render(<ToastProvider><RecapControlScreen initial={{ ...sampleRecapBoard("night-bingo", state), sample: false }} /></ToastProvider>);
const announceButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Umumkan rekap" });

describe("the panitia", () => {
  it("opens a kelompok that finished early, with its photos, while the others still play", () => {
    draw("jalan");
    expect(announceButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /^OPUS/ }));
    const sheet = within(screen.getByRole("dialog", { name: "Hasil OPUS" }));
    expect(sheet.getAllByRole("button", { name: /^Buka foto/ })).toHaveLength(9);
    fireEvent.click(sheet.getByRole("button", { name: "Buka foto Aero Test" }));
    expect(sheet.getByText(/foto 1 dari 9/)).toBeTruthy();
  });

  it("is sent to the photos first when time is up and some still wait", () => {
    draw("habis");
    expect(announceButton().disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Periksa foto" })).toBeTruthy();
    expect(screen.queryByText(/Kalimat untuk MC/)).toBeNull();
  });

  it("is asked before everyone hears it", async () => {
    request.mockResolvedValue({ data: { ...sampleRecapBoard("night-bingo", "diumumkan"), sample: false }, message: "Rekap diumumkan." });
    draw("selesai");
    fireEvent.click(announceButton());
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Umumkan" }));
    await waitFor(() => expect(screen.getByText("Rekap diumumkan", { selector: "h2" })).toBeTruthy());
    expect(request).toHaveBeenCalledWith(expect.stringContaining("/kelola/rekap/night-bingo"), expect.objectContaining({ json: { action: "umumkan" } }));
  });
});

it("a participant sees their own kelompok, and the ranking only where the podium told it", () => {
  const { unmount } = render(<RecapScreen view={sampleRecapView("night-bingo")} />);
  expect(screen.getByText("8 dari 9 misi sah")).toBeTruthy();
  expect(screen.queryByText("OPUS")).toBeNull();
  expect(screen.queryByText("Peringkat")).toBeNull();
  unmount();
  render(<RecapScreen view={sampleRecapView("karaoke")} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(6);
});
