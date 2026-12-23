import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type { NavigatorCarbonList } from "@/lib/main-wam/navigator-karbon";
import { sampleCarbonModel } from "@/lib/main-wam/peserta/sample";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { CarbonScreen } from "@/components/main-wam/peserta/karbon/CarbonScreen";
import { NavigatorCarbonScreen } from "./NavigatorCarbonScreen";

/* Navigator WAM → Jejak karbon peserta: the summary, only people without an entry, the four tap questions, saving, a 409. Made-up people only. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/navigator/karbon" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026/navigator/karbon"); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const list = (over: Partial<NavigatorCarbonList> = {}): NavigatorCarbonList => ({
  people: [
    { id: "p-1", name: "Bayu", department: "Creative", photo: null },
    { id: "p-2", name: "Citra", department: "HRGA", photo: null },
    { id: "p-3", name: "Fajar Nugroho Wicaksono Panjang Sekali", department: "Finance", photo: null },
  ],
  filled: 54, total: 57, open: true, storage: "ok", ...over,
});

function stubFetch(response: { ok: boolean; status?: number; body: unknown }) {
  const fetchMock = vi.fn(async () => ({ ok: response.ok, status: response.status ?? 200, json: async () => response.body }) as unknown as Response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const rows = () => within(screen.getByRole("list", { name: "Belum mengisi" })).getAllByRole("listitem");
const sheet = () => screen.getByRole("dialog");
const tap = (name: string) => fireEvent.click(within(sheet()).getByRole("button", { name }));
/** One answer of one question (the bottle and charge questions share "0" and "1"). */
const pick = (question: string, name: string) => fireEvent.click(within(within(sheet()).getByRole("group", { name: question })).getByRole("button", { name }));
const BOTTLES = "3. Botol plastik yang dipakai hari ini?";
const CHARGES = "4. Isi daya HP berapa kali?";

describe("Navigator WAM: Jejak karbon peserta", () => {
  it("shows how many have not filled it, the progress, only people without an entry, and the note", () => {
    render(<NavigatorCarbonScreen initial={list()} />);
    expect(screen.getByText("3 peserta belum mengisi")).toBeTruthy();
    expect(screen.getByText("54 dari 57 sudah terisi")).toBeTruthy();
    expect(rows().map(row => row.querySelector("button")?.textContent)).toEqual(["Bantu isi untuk Bayu", "Bantu isi untuk Citra", "Bantu isi untuk Fajar Nugroho Wicaksono Panjang Sekali"]);
    expect(screen.getByText("Peserta yang sudah mengisi tidak muncul di sini, jadi isiannya tidak tertimpa.")).toBeTruthy();
  });

  it("searches by name", () => {
    render(<NavigatorCarbonScreen initial={list()} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari nama peserta" }), { target: { value: "cit" } });
    expect(rows()).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari nama peserta" }), { target: { value: "zzz" } });
    expect(screen.getByText("Nama tidak ditemukan")).toBeTruthy();
  });

  it("the sheet asks four tap questions and saves the calculator's answer for that person, who then leaves the list", async () => {
    const fetchMock = stubFetch({ ok: true, body: { ok: true, data: { employeeId: "p-1" }, message: "Jejak karbon peserta disimpan." } });
    render(<NavigatorCarbonScreen initial={list()} />);
    fireEvent.click(screen.getByRole("button", { name: "Bantu isi untuk Bayu" }));
    expect(within(sheet()).getByText("1. Berangkat naik apa?")).toBeTruthy();

    // Nothing answered yet: no request, a plain message.
    fireEvent.click(within(sheet()).getByRole("button", { name: "Simpan untuk Bayu" }));
    expect(within(sheet()).getByRole("alert").textContent).toBe("Jawab semua pertanyaan dulu.");
    expect(fetchMock).not.toHaveBeenCalled();

    tap("Motor"); tap("5 sampai 15 km"); tap("3 atau lebih"); tap("2 atau lebih");
    expect(within(sheet()).getByRole("button", { name: "Motor" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(sheet()).getByRole("button", { name: "Simpan untuk Bayu" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(mainWamApi.navigatorCarbon);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ employeeId: "p-1", answer: { own: { from: "Rumah", mode: "motor", km: 10, roundTrip: true }, bottles: 3, laptopHours: 0, phoneCharges: 2 } });
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.queryByRole("button", { name: "Bantu isi untuk Bayu" })).toBeNull();
    expect(screen.getByText("2 peserta belum mengisi")).toBeTruthy();
    expect(screen.getByText("55 dari 57 sudah terisi")).toBeTruthy();
  });

  it("the group trip needs no distance and sends no own trip", async () => {
    const fetchMock = stubFetch({ ok: true, body: { ok: true, data: {}, message: "" } });
    render(<NavigatorCarbonScreen initial={list()} />);
    fireEvent.click(screen.getByRole("button", { name: "Bantu isi untuk Citra" }));
    tap("Ikut rombongan"); pick(BOTTLES, "0"); pick(CHARGES, "1");
    expect(within(sheet()).queryByRole("button", { name: "Di bawah 5 km" })).toBeNull();
    fireEvent.click(within(sheet()).getByRole("button", { name: "Simpan untuk Citra" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)).answer).toEqual({ own: null, bottles: 0, laptopHours: 0, phoneCharges: 1 });
  });

  it("someone who filled it meanwhile (409) leaves the list; their answer is not touched", async () => {
    stubFetch({ ok: false, status: 409, body: { ok: false, message: "Peserta ini sudah mengisi Jejak karbon. Isiannya tidak diubah." } });
    render(<NavigatorCarbonScreen initial={list()} />);
    fireEvent.click(screen.getByRole("button", { name: "Bantu isi untuk Citra" }));
    tap("Lainnya"); pick(BOTTLES, "1"); pick(CHARGES, "0");
    fireEvent.click(within(sheet()).getByRole("button", { name: "Simpan untuk Citra" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Bantu isi untuk Citra" })).toBeNull());
  });

  it("closed or without storage: no Bantu isi", () => {
    render(<NavigatorCarbonScreen initial={list({ open: false })} />);
    expect(screen.queryByRole("button", { name: /Bantu isi/ })).toBeNull();
    expect(screen.getByText("Pengisian sudah ditutup.")).toBeTruthy();
  });

  it("everyone filled: says so", () => {
    render(<NavigatorCarbonScreen initial={list({ people: [], filled: 57 })} />);
    expect(screen.getByText("Semua peserta sudah mengisi")).toBeTruthy();
    expect(screen.getByText("Tidak ada yang perlu dibantu")).toBeTruthy();
  });

  it("the Navigator's own Jejak karbon: the same calculator, no points note, and a row to this list", () => {
    // CarbonBody passes karbonPoints null and navigatorHelp for a Navigator.
    render(<CarbonScreen model={sampleCarbonModel({ now: "2027-01-04T21:00:00+07:00" })} karbonPoints={null} navigatorHelp />);
    expect(document.querySelector("[data-point-hint]")).toBeNull();
    expect(screen.getByRole("link", { name: /Bantu peserta yang belum mengisi/ }).getAttribute("href")).toBe(mainWamPath.navigatorCarbon);
  });
});
