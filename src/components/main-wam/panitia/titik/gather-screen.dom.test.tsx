// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { gatherHistorySample, gatherKnownSample, gatherSample } from "@/app/dev-preview/wam2026/panitia/titik-sample";
import { ToastProvider } from "@/components/main-wam/ui";

/* Titik kumpul, the panitia's screen: save a place without typing coordinates, turn it on, and record by hand who has no usable phone. */

const request = vi.hoisted(() => vi.fn());
vi.mock("@/components/main-wam/peserta/request", async original => ({ ...(await original<object>()), mwRequest: request }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: () => undefined }), usePathname: () => "/wam2026/kelola/titik" }));
const { GatherScreen } = await import("./GatherScreen");
const { HistoryScreen } = await import("./HistoryScreen");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
const on = gatherSample("aktif"), off = gatherSample("siap");
beforeEach(() => { request.mockReset(); request.mockResolvedValue({ data: on, message: "Beres." }); });
afterEach(cleanup);
const draw = (board = on) => render(<ToastProvider><GatherScreen initial={board} known={gatherKnownSample} /></ToastProvider>);
const posted = () => request.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => init.json);

describe("GatherScreen", () => {
  it("counts who is there and lists the others by where they are", () => {
    draw();
    const there = on.rows.filter(row => row.arrivedAt).length;
    expect(screen.getByText(`${there} dari ${on.rows.length} sudah sampai`)).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 3 }).map(node => node.textContent)).toEqual(["Dekat Hotel Contoh 2", "Di tempat lain 1", "Lokasi belum terbaca 2", "Belum membuka aplikasi 1"]);
  });

  it("turns a saved place on with its hours, and the notification only if it stays on", async () => {
    draw(off);
    fireEvent.click(screen.getByRole("button", { name: "Aktifkan Stasiun Contoh" }));
    const sheet = within(screen.getByRole("dialog", { name: "Aktifkan Stasiun Contoh" }));
    fireEvent.click(sheet.getByRole("switch"));
    fireEvent.click(sheet.getByText("4 jam"));
    fireEvent.change(sheet.getByLabelText("Untuk sesi"), { target: { value: off.sessions[1].id } });
    expect(posted()).toEqual([]);
    fireEvent.click(sheet.getByRole("button", { name: "Aktifkan titik" }));
    await waitFor(() => expect(posted()).toEqual([{ action: "aktifkan", pointId: off.points[0].id, hours: 4, notify: false, sessionId: off.sessions[1].id }]));
  });

  it("takes a trial out of the history only after a yes", async () => {
    const past = { ...on, run: { ...on.run!, open: false, closedAt: on.run!.closesAt } };
    draw(past);
    fireEvent.click(screen.getByRole("button", { name: "Hapus dari riwayat" }));
    expect(posted()).toEqual([]);
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hapus dari riwayat" }));
    await waitFor(() => expect(posted()).toEqual([{ action: "buang", runId: past.run.id }]));
  });

  it("the history per person starts with who was recorded least, and says why when it knows", () => {
    render(<HistoryScreen data={gatherHistorySample()} />);
    const rows = screen.getAllByRole("button").map(node => node.textContent);
    expect(rows[0]).toContain("Tercatat 0 dari 2");
    expect(rows.at(-1)).toContain("Tercatat 2 dari 2");
    fireEvent.click(screen.getByRole("button", { name: /Contoh Sepuluh/ }));
    const sheet = within(screen.getByRole("dialog", { name: "Contoh Sepuluh" }));
    expect(sheet.getByText(/Tidak tercatat\. Belum mengizinkan lokasi, jam 07\.08/)).toBeTruthy();
    expect(sheet.getByText(/Tidak tercatat\. Tidak membuka aplikasi/)).toBeTruthy();
  });

  it("records someone by hand", async () => {
    draw();
    fireEvent.click(screen.getAllByRole("button", { name: /^Catat sampai / })[0]);
    await waitFor(() => expect(posted()).toEqual([expect.objectContaining({ action: "hadir", runId: on.run!.id, present: true })]));
  });

  it("saves a place from a Google Maps link, and never without a location", async () => {
    draw(off);
    fireEvent.click(screen.getByRole("button", { name: "Tambah titik" }));
    const sheet = within(screen.getByRole("dialog", { name: "Tambah titik" }));
    fireEvent.change(sheet.getByLabelText("Nama titik"), { target: { value: "Stasiun B" } });
    fireEvent.click(sheet.getByText("Tautan peta"));
    fireEvent.click(sheet.getByRole("button", { name: "Simpan titik" }));
    expect(sheet.getByText("Lokasi titik belum ada.")).toBeTruthy();
    expect(posted()).toEqual([]);
    fireEvent.change(sheet.getByLabelText("Tautan Google Maps"), { target: { value: "https://www.google.com/maps/place/X/@-7.1,112.1,17z/data=!3d-7.25!4d112.75" } });
    fireEvent.click(sheet.getByRole("button", { name: "Simpan titik" }));
    await waitFor(() => expect(posted()).toEqual([{ action: "simpan", name: "Stasiun B", lat: -7.25, lng: 112.75, radiusM: 200 }]));
  });

  it("refuses a reading too coarse to be the point", async () => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { watchPosition: (ok: PositionCallback, no: PositionErrorCallback) => { ok({ coords: { latitude: 1, longitude: 2, accuracy: 900 } } as GeolocationPosition); no({ code: 3, PERMISSION_DENIED: 1 } as GeolocationPositionError); return 1; }, clearWatch: () => undefined } });
    draw(off);
    fireEvent.click(screen.getByRole("button", { name: "Tambah titik" }));
    fireEvent.click(screen.getByRole("button", { name: "Baca lokasi HP saya" }));
    expect(await screen.findByText(/Lokasi kurang akurat \(900 m\)/)).toBeTruthy();
  });

  it("before the migration says it waits", () => {
    draw({ ...off, migrated: false });
    expect(screen.getByText("Menunggu pembaruan sistem")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
