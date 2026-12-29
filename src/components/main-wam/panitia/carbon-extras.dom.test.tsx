import axe from "axe-core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type { CarbonExtraBoard } from "@/lib/main-wam/panitia/carbon-extra";
import { mainWamApi } from "@/lib/routes";
import { CarbonExtras } from "./CarbonExtras";

/* Kelola, Jejak karbon: the panitia add, change and remove an extra meal, trip or waste entry for the whole event. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026"); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const board: CarbonExtraBoard = { storage: "ok", people: 120, rows: [
  { id: "a", input: { kind: "perjalanan", note: "Belanja logistik", vehicle: "mobil", km: 15, vehicles: 2, roundTrip: true }, byName: "Dimas", at: "2027-01-06T09:05:00+07:00" },
  { id: "b", input: { kind: "sampah", note: "", kg: 38.5 }, byName: "Rani", at: "2027-01-05T13:40:00+07:00" },
] };
const empty = { ...board, rows: [] };
function stub(body: unknown, ok = true) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => ({ ok, status: ok ? 200 : 500, json: async () => body }) as unknown as Response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const sent = (mock: ReturnType<typeof stub>) => ({ url: mock.mock.calls[0][0], method: mock.mock.calls[0][1].method, body: JSON.parse(String(mock.mock.calls[0][1].body)) });

describe("Tambahan acara", () => {
  it("lists each entry with its amount, who wrote it and its kilograms, and the sum", () => {
    render(<CarbonExtras initial={board} canEdit />);
    const rows = within(screen.getByRole("list", { name: "Tambahan acara" })).getAllByRole("listitem");
    expect(rows[0].textContent).toContain("Belanja logistik");
    expect(rows[0].textContent).toContain("2 mobil, 15 km, pulang-pergi");
    expect(rows[0].textContent).toContain("Dimas");
    expect(rows[1].textContent).toContain("Sampah");
    expect(rows[1].textContent).toContain("38,5 kg");
    expect(screen.getByText(/CO₂e dibagi 120 peserta/)).toBeTruthy();
  });

  it("adds waste: an empty weight is refused in words, then it is sent and the list follows the server", async () => {
    const fetchMock = stub({ ok: true, data: { ...board, rows: [board.rows[1]] }, message: "Catatan disimpan." });
    render(<CarbonExtras initial={empty} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Tambah catatan" }));
    fireEvent.click(screen.getByRole("radio", { name: "Sampah" }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(screen.getByText("Isi berat sampah sampai 10.000 kg.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Berat sampah" }), { target: { value: "38.5" } });
    expect(screen.getByText("19 kg CO₂e")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(screen.getByRole("list", { name: "Tambahan acara" })).toBeTruthy());
    expect(sent(fetchMock)).toEqual({ url: mainWamApi.carbonExtras, method: "POST", body: { input: { kind: "sampah", note: "", kg: 38.5 } } });
  });

  it("tapping an entry changes it; removing asks first", async () => {
    const fetchMock = stub({ ok: true, data: empty, message: "Catatan dihapus." });
    render(<CarbonExtras initial={board} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: /Belanja logistik/ }));
    expect((screen.getByRole("spinbutton", { name: "Jarak sekali jalan" }) as HTMLInputElement).value).toBe("15");
    fireEvent.click(screen.getByRole("button", { name: "Hapus catatan" }));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hapus catatan" }));
    await waitFor(() => expect(screen.getByText("Belum ada catatan tambahan.")).toBeTruthy());
    expect(sent(fetchMock)).toEqual({ url: mainWamApi.carbonExtras, method: "DELETE", body: { id: "a" } });
  });

  it("a failed save keeps what was typed and says why", async () => {
    stub({ ok: false, message: "Server belum dapat menyimpan." }, false);
    render(<CarbonExtras initial={empty} canEdit initialSheet="makan" />);
    fireEvent.change(screen.getByRole("spinbutton", { name: "Jumlah porsi" }), { target: { value: "120" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Server belum dapat menyimpan.");
    expect((screen.getByRole("spinbutton", { name: "Jumlah porsi" }) as HTMLInputElement).value).toBe("120");
  });

  it("without storage or with the module off nothing can be added", () => {
    const { unmount } = render(<CarbonExtras initial={{ ...empty, storage: "waiting" }} canEdit />);
    expect(screen.getByText("Penyimpanan Jejak karbon menunggu pembaruan sistem.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
    render(<CarbonExtras initial={board} canEdit={false} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("axe finds nothing to fix, list and sheet", async () => {
    render(<CarbonExtras initial={board} canEdit initialSheet="perjalanan" />);
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
  });
});
