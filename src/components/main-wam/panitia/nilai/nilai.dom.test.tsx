import axe from "axe-core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { DEFAULT_SETUP, NO_WINNERS, type ManualBoard, type OlympicsBoard } from "@/lib/main-wam/nilai";
import { mainWamApi } from "@/lib/routes";
import { ManualScreen } from "./ManualScreen";
import { OlympicsScreen } from "./OlympicsScreen";

/* Gelanggang Nusantara and Nilai manual on the panitia's phone. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026"); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const groups = Array.from({ length: 6 }, (_, i) => ({ id: `g${i + 1}`, number: i + 1, name: `Tim ${i + 1}` }));
const olympics: OlympicsBoard = { groups, points: DEFAULT_SETUP.points, sports: DEFAULT_SETUP.sports.map(sport => ({ ...sport, winners: NO_WINNERS })), manual: false, locked: false };
const done: OlympicsBoard = { ...olympics, sports: olympics.sports.map(sport => ({ ...sport, winners: ["g2", "g1", "g3"] })) };
const manual: ManualBoard = { groups, locked: false, items: [{ key: "olympics", title: "Gelanggang Nusantara", values: {} }, { key: "workshop", title: "Contoh Workshop", values: {} }] };
function stub(data: unknown, ok = true) {
  const mock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => ({ ok, status: ok ? 200 : 409, json: async () => (ok ? { ok, data } : { ok, message: "Skor sudah dikunci." }) }) as unknown as Response);
  vi.stubGlobal("fetch", mock);
  return mock;
}
const sent = (mock: ReturnType<typeof stub>) => ({ url: mock.mock.calls[0][0], body: JSON.parse(String(mock.mock.calls[0][1].body)) });
const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("Gelanggang Nusantara", () => {
  it("fills in a sport: a kelompok picked again moves to its new place, and the board follows the server", async () => {
    const fetchMock = stub(done);
    render(<OlympicsScreen initial={olympics} manages={false} />);
    fireEvent.click(button("Isi juara Estafet renang"));
    const pick = (place: number, team: number) => fireEvent.click(within(screen.getByRole("group", { name: `Juara ${place}` })).getByRole("button", { name: `Tim ${team}` }));
    pick(1, 1); pick(1, 2); pick(2, 1); pick(3, 1);
    fireEvent.click(button("Simpan juara"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sent(fetchMock)).toEqual({ url: mainWamApi.olympics, body: { sportId: "renang", winners: ["g2", null, "g1"] } });
    await screen.findByText("Poinnya sudah masuk Klasemen");
    const [first] = within(screen.getByLabelText("Juara umum", { selector: "div" })).getAllByText(/^Tim /);
    expect(first.textContent).toBe("Tim 2");
    expect(screen.getByText("+300")).toBeTruthy();
  });

  it("shows no points before every sport is filled in, and the setup only to who manages", () => {
    render(<OlympicsScreen initial={{ ...done, sports: [...done.sports.slice(0, 2), olympics.sports[2]] }} manages={false} />);
    expect(screen.getByText("2 dari 3 cabang sudah lengkap")).toBeTruthy();
    expect(screen.queryByText("+300")).toBeNull();
    expect(screen.queryByRole("button", { name: "Atur poin dan cabang" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Isi nilai manual" })).toBeNull();
  });

  it("changes the points and warns about the juara of a removed sport", async () => {
    const fetchMock = stub(done);
    render(<OlympicsScreen initial={done} manages />);
    fireEvent.click(button("Atur poin dan cabang"));
    fireEvent.change(screen.getByLabelText("Juara 1"), { target: { value: "50" } });
    fireEvent.click(button("Simpan"));
    expect(screen.getByRole("alert").textContent).toMatch(/juara 1 paling besar/);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Juara 1"), { target: { value: "400" } });
    fireEvent.click(button("Hapus Badminton"));
    expect(screen.getByText(/Juara Badminton tidak dihitung lagi/)).toBeTruthy();
    fireEvent.click(button("Simpan"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sent(fetchMock)).toEqual({ url: mainWamApi.olympicsSetup, body: { points: [400, 200, 100], sports: DEFAULT_SETUP.sports.slice(1) } });
  });

  it("cannot be changed while the scores are locked, and a refusal keeps the sheet open", async () => {
    const { unmount } = render(<OlympicsScreen initial={{ ...done, locked: true }} manages />);
    expect(screen.queryByRole("button", { name: /juara|Atur/i })).toBeNull();
    unmount();
    stub(null, false);
    render(<OlympicsScreen initial={done} manages />);
    fireEvent.click(button("Ubah juara Badminton"));
    fireEvent.click(button("Simpan juara"));
    expect((await screen.findByRole("alert")).textContent).toBe("Skor sudah dikunci.");
  });
});

describe("Nilai manual", () => {
  it("asks for every kelompok, then sends them all", async () => {
    const values = Object.fromEntries(groups.map((group, i) => [group.id, i * 100]));
    const fetchMock = stub({ ...manual, items: [manual.items[0], { ...manual.items[1], values }] });
    render(<ManualScreen initial={manual} />);
    fireEvent.click(button("Isi nilai Contoh Workshop"));
    fireEvent.click(button("Simpan nilai"));
    expect(screen.getAllByText("Isi nilai, atau 0.")).toHaveLength(6);
    groups.forEach((group, i) => fireEvent.change(screen.getByLabelText(group.name), { target: { value: String(i * 100) } }));
    fireEvent.click(button("Simpan nilai"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sent(fetchMock)).toEqual({ url: mainWamApi.manualPoints, body: { key: "workshop", values } });
    await screen.findByText("Memakai nilai manual");
    expect(screen.getByText("Penilaian juri di HP tidak dihitung.")).toBeTruthy();
  });

  it("asks before taking the points away", async () => {
    const values = Object.fromEntries(groups.map(group => [group.id, 5]));
    const fetchMock = stub(manual);
    render(<ManualScreen initial={{ ...manual, items: [{ ...manual.items[0], values }, manual.items[1]] }} />);
    fireEvent.click(button("Ubah nilai Gelanggang Nusantara"));
    fireEvent.click(button("Hapus nilai manual"));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(button("Hapus nilai"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sent(fetchMock).body).toEqual({ key: "olympics", values: {} });
  });
});

it("both screens pass axe", async () => {
  const { container } = render(<main><OlympicsScreen initial={done} manages /><ManualScreen initial={manual} /></main>);
  const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(violations.map(item => item.id)).toEqual([]);
});
