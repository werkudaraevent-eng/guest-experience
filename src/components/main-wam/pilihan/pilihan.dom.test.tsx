import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ToastProvider } from "@/components/main-wam/ui";
import type { PanitiaApi } from "@/components/main-wam/panitia/api";
import { PanitiaApiContext } from "@/components/main-wam/panitia/api";
import type { ChoiceOptionView, ChoiceResult, ChoiceView } from "@/lib/main-wam/pilihan";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { ChoiceHomeCard } from "./ChoiceHomeCard";
import { ChoiceResultScreen, ChoiceResultsScreen } from "./ChoiceResults";
import { ChoiceScreen } from "./ChoiceScreen";
import { ChoicesScreen } from "./ChoicesScreen";
import { QuotaScreen } from "./QuotaScreen";

/* Pilihan peserta (21c) as people use it: Beranda's card, one choice (pick, save, full, closed), and the panitia's results. */

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace }), usePathname: () => "/wam2026/pilihan" }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026/pilihan"); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const MENU = "00000000-0000-4000-8210-000000000001";
const WELL = "00000000-0000-4000-8210-000000000002";
const opt = (n: number) => `00000000-0000-4000-8211-00000000000${n}`;

function option(id: string, label: string, detail: string, stock: number | null, taken: number, mine = false): ChoiceOptionView {
  const left = stock === null ? null : Math.max(0, stock - taken);
  return { id, label, detail, stock, taken, left, full: left === 0 && !mine, mine };
}

function menuChoice(over: Partial<ChoiceView> = {}): ChoiceView {
  return {
    id: MENU, title: "Menu makan malam Award Night", body: "Pilih satu menu untuk Rabu, 7 Januari.", mode: "satu", maxPicks: 1,
    closesAt: "2027-01-05T18:00:00+07:00", closed: false, answeredAt: null, answered: 41, reached: 57, allTaken: false,
    options: [option(opt(1), "Ayam bakar madu", "Nasi, tumis sayur, sambal matah", null, 19), option(opt(2), "Sapi lada hitam", "Nasi, tumis sayur, kentang panggang", null, 22)],
    ...over,
  };
}

function wellnessChoice(over: Partial<ChoiceView> = {}): ChoiceView {
  return {
    id: WELL, title: "Wellness pagi", body: "Tempat terbatas: yang lebih dulu memilih dapat tempat.", mode: "beberapa", maxPicks: 2,
    closesAt: "2027-01-06T20:00:00+07:00", closed: false, answeredAt: null, answered: 30, reached: 57, allTaken: false,
    options: [
      option(opt(3), "Yoga di taman", "06.00 · Taman hotel", 15, 12),
      option(opt(4), "Jalan pagi ke Alun-Alun", "06.00 · kumpul di lobi", 20, 8),
      option(opt(5), "Spa refleksi", "", 8, 8),
      option(opt(6), "Sound healing", "06.30 · Ruang serbaguna", 10, 9),
    ],
    ...over,
  };
}

type Reply = { status?: number; body: unknown };
/** fetch answers in turn, and remembers what was asked. */
function mockFetch(...replies: Reply[]) {
  const queue = [...replies];
  const fn = vi.fn(async (_url: string, _init?: RequestInit) => {
    const reply = queue.shift() ?? { status: 500, body: { ok: false, message: "Tidak ada jawaban." } };
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
const sentJson = (fn: ReturnType<typeof mockFetch>, call = 0) => JSON.parse(String(fn.mock.calls[call][1]?.body ?? "null"));

const withToast = (node: ReactNode) => render(<ToastProvider>{node}</ToastProvider>);

describe("a menu with photos", () => {
  it("shows each option's photo beside its name, and none for an option without one", () => {
    const choice = menuChoice();
    choice.options[0].image = "/wam/makan/nasi-campur-ayam.webp";
    withToast(<ChoiceScreen choice={choice} />);
    const [ayam, sapi] = screen.getAllByRole("radio").map(input => input.closest("label")!);
    expect(ayam.querySelector("img")!.getAttribute("src")).toBe("/wam/makan/nasi-campur-ayam.webp");
    expect(sapi.querySelector("img")).toBeNull();
    // The name says what it is; the photo is not read out twice.
    expect(screen.getByRole("radio", { name: /^Ayam bakar madu/ })).toBeTruthy();
  });
});

describe("Beranda's choice card (P01)", () => {
  it("says it is open, when it closes, how many chose, and leads to the choice", () => {
    render(<ChoiceHomeCard choice={menuChoice()} />);
    expect(screen.getByText("Pilihan dibuka")).toBeTruthy();
    expect(screen.getByText("Tutup Selasa 18.00")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Menu makan malam Award Night" })).toBeTruthy();
    expect(screen.getByText("41 dari 57 peserta sudah memilih")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pilih sekarang" }).getAttribute("href")).toBe(mainWamPath.choice(MENU));
    cleanup();
    render(<ChoiceHomeCard choice={menuChoice({ answeredAt: "2027-01-04T07:05:00Z" })} />);
    expect(screen.getByRole("link", { name: "Ubah pilihan" })).toBeTruthy();
  });
});

describe("Pilihan list", () => {
  it("puts the open choices first and says when nothing reached me yet", () => {
    render(<ChoicesScreen migrated choices={[menuChoice({ closed: true, answeredAt: "2027-01-04T07:05:00Z" }), wellnessChoice()]} />);
    const links = screen.getAllByRole("link");
    expect(links[0].getAttribute("href")).toBe(mainWamPath.choice(WELL));
    expect(screen.getByRole("heading", { name: "Sudah ditutup" })).toBeTruthy();
    cleanup();
    render(<ChoicesScreen migrated choices={[]} />);
    expect(screen.getByRole("heading", { name: "Belum ada pilihan" })).toBeTruthy();
  });
});

describe("One choice (P02–P06)", () => {
  it("picks one, saves it, then shows the green card with what I picked", async () => {
    const saved = menuChoice({
      answeredAt: "2027-01-04T07:05:00Z", answered: 42,
      options: [option(opt(1), "Ayam bakar madu", "Nasi, tumis sayur, sambal matah", null, 19), option(opt(2), "Sapi lada hitam", "Nasi, tumis sayur, kentang panggang", null, 23, true)],
    });
    const fetchMock = mockFetch({ body: { ok: true, data: { choice: saved }, message: "Pilihanmu tersimpan." } });
    withToast(<ChoiceScreen choice={menuChoice()} />);
    expect(screen.getByText("Tutup Selasa 18.00")).toBeTruthy();
    // Nothing picked yet: the server is not asked.
    fireEvent.click(screen.getByRole("button", { name: "Simpan pilihan" }));
    expect(screen.getByText("Pilih dulu.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: /Ayam bakar madu/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Sapi lada hitam/ }));
    expect((screen.getByRole("radio", { name: /Ayam bakar madu/ }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Simpan pilihan" }));
    await screen.findByRole("heading", { name: "Pilihanmu tersimpan" });
    expect(fetchMock.mock.calls[0][0]).toBe(mainWamApi.choice(MENU));
    expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");
    expect(sentJson(fetchMock)).toEqual({ optionIds: [opt(2)] });
    expect(screen.getByText("Kamu memilih Sapi lada hitam · 14.05")).toBeTruthy();
    expect(screen.getByText("Bisa diubah sampai Selasa, 5 Januari 18.00")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
    // Ubah pilihan goes back to the options with my pick checked.
    fireEvent.click(screen.getByRole("button", { name: "Ubah pilihan" }));
    expect((screen.getByRole("radio", { name: /Sapi lada hitam/ }) as HTMLInputElement).checked).toBe(true);
  });

  it("lets me pick several up to the maximum and no more", () => {
    mockFetch();
    withToast(<ChoiceScreen choice={wellnessChoice()} />);
    expect(screen.getByText("Pilih paling banyak 2. Pilihanmu bisa diubah sampai pilihan ditutup.")).toBeTruthy();
    const box = (name: RegExp) => screen.getByRole("checkbox", { name }) as HTMLInputElement;
    fireEvent.click(box(/Yoga di taman/));
    fireEvent.click(box(/Jalan pagi/));
    fireEvent.click(box(/Sound healing/));
    expect(box(/Yoga di taman/).checked).toBe(true);
    expect(box(/Jalan pagi/).checked).toBe(true);
    expect(box(/Sound healing/).checked).toBe(false);
    expect(screen.getByText("Pilih paling banyak 2. Pilihanmu bisa diubah sampai pilihan ditutup.", { selector: "[role=alert] *" })).toBeTruthy();
    // Taking one off makes room again.
    fireEvent.click(box(/Yoga di taman/));
    fireEvent.click(box(/Sound healing/));
    expect(box(/Sound healing/).checked).toBe(true);
  });

  it("dims a full option and does not let me pick it", () => {
    mockFetch();
    withToast(<ChoiceScreen choice={wellnessChoice()} />);
    const spa = screen.getByRole("checkbox", { name: /Spa refleksi/ }) as HTMLInputElement;
    expect(spa.disabled).toBe(true);
    expect(screen.getByText("Penuh · 8 dari 8 terisi")).toBeTruthy();
    expect(screen.getByText("06.00 · Taman hotel · sisa 3 dari 15")).toBeTruthy();
  });

  it("when someone took the last place in between, says so, reads the options again and keeps the screen", async () => {
    const after = wellnessChoice({ options: wellnessChoice().options.map(item => item.label === "Sound healing" ? option(item.id, item.label, item.detail, 10, 10) : item) });
    const fetchMock = mockFetch(
      { status: 409, body: { ok: false, message: "Sound healing baru saja penuh. Pilih yang lain." } },
      { body: { ok: true, data: { choice: after } } },
    );
    withToast(<ChoiceScreen choice={wellnessChoice()} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Sound healing/ }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan pilihan" }));
    expect(await screen.findByText("Sound healing baru saja penuh. Pilih yang lain.")).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe(mainWamApi.choice(WELL));
    await waitFor(() => expect((screen.getByRole("checkbox", { name: /Sound healing/ }) as HTMLInputElement).disabled).toBe(true));
    expect((screen.getByRole("checkbox", { name: /Sound healing/ }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole("button", { name: "Simpan pilihan" })).toBeTruthy();
  });

  it("once closed, shows my pick read-only with nothing to save", () => {
    const closed = menuChoice({ closed: true, answeredAt: "2027-01-04T07:05:00Z", options: [option(opt(1), "Ayam bakar madu", "", null, 20, true), option(opt(2), "Sapi lada hitam", "", null, 22)] });
    withToast(<ChoiceScreen choice={closed} />);
    expect(screen.getByRole("heading", { name: "Pilihan sudah ditutup" })).toBeTruthy();
    expect(screen.getByText("Pilihanmu: Ayam bakar madu")).toBeTruthy();
    for (const radio of screen.getAllByRole("radio")) expect((radio as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Simpan pilihan" })).toBeNull();
  });
});

describe("a choice whose total is used up", () => {
  it("says so and offers nothing to save", () => {
    withToast(<ChoiceScreen choice={menuChoice({ allTaken: true })} />);
    expect(screen.getByText("Semua tempat sudah penuh. Kabari panitia.")).toBeTruthy();
    for (const radio of screen.getAllByRole("radio")) expect((radio as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Simpan pilihan" })).toBeNull();
  });
});

describe("Hasil pilihan (panitia)", () => {
  const result = (over: Partial<ChoiceResult> = {}): ChoiceResult => ({
    id: MENU, title: "Menu Award Night", mode: "satu", maxPicks: 1, closesAt: "2027-01-05T18:00:00+07:00", closed: false,
    createdAt: "2027-01-04T02:00:00Z", by: "Dimas", audience: "Semua peserta", answered: 42, reached: 57, total: null, active: true, forAll: false, testing: false, editable: false,
    options: [
      { ...option(opt(1), "Ayam", "", null, 19), mine: false, people: [{ id: "p1", name: "Rani Larasati", department: "CoE" }] },
      { ...option(opt(2), "Sapi", "", null, 23), mine: false, people: [{ id: "p2", name: "Bima Sakti", department: "Finance" }] },
    ],
    waiting: [{ id: "p3", name: "Dewi Anggraini", department: "HR" }],
    ...over,
  });
  const api = (): PanitiaApi => ({ refresh: vi.fn(), navigate: vi.fn() } as unknown as PanitiaApi);
  const draw = (choices: ChoiceResult[], given = api()) => render(<ToastProvider><PanitiaApiContext.Provider value={given}>
    <ChoiceResultsScreen migrated choices={choices} now="2027-01-04T10:00:00+07:00" />
  </PanitiaApiContext.Provider></ToastProvider>);

  it("shows the numbers per option and reminds who has not chosen", async () => {
    const fetchMock = mockFetch({ body: { ok: true, data: { count: 15 }, message: "Pengingat terkirim ke 15 orang." } });
    draw([result()]);
    expect(screen.getByText("Ayam 19 · Sapi 23 · belum memilih 15")).toBeTruthy();
    expect(screen.getByText("42 dari 57 sudah memilih")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Unduh daftar/ }).getAttribute("href")).toBe(mainWamApi.choiceExport(MENU));
    fireEvent.click(screen.getByRole("button", { name: "Ingatkan 15 orang" }));
    expect(await screen.findByText("Pengingat terkirim ke 15 orang")).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toBe(mainWamApi.choiceRemind(MENU));
    expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");
  });

  it("closes a choice after asking, and the card turns to Ditutup", async () => {
    const given = api();
    const fetchMock = mockFetch({ body: { ok: true, data: { result: result({ closed: true }) }, message: "Pilihan ditutup." } });
    draw([result()], given);
    fireEvent.click(screen.getByRole("button", { name: "Tutup pilihan" }));
    const dialog = screen.getByRole("alertdialog", { name: "Tutup pilihan sekarang?" });
    expect(fetchMock).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Tutup pilihan" })); });
    await waitFor(() => expect(screen.getByText("Ditutup")).toBeTruthy());
    expect(fetchMock.mock.calls[0][0]).toBe(mainWamApi.choiceManage(MENU));
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PATCH");
    expect(sentJson(fetchMock)).toEqual({ action: "tutup" });
    expect(screen.queryByRole("button", { name: "Ingatkan 15 orang" })).toBeNull();
    expect(given.refresh).toHaveBeenCalled();
  });

  /* Olahraga pagi: for every peserta, with a total, prepared before anyone is told. */
  const sport = (over: Partial<ChoiceResult> = {}) => result({
    title: "Olahraga pagi", closesAt: "2027-01-06T18:00:00+07:00", answered: 0, reached: 58, total: 58, forAll: true, editable: true, by: null,
    options: [
      { ...option(opt(1), "Jalan pagi", "", 50, 0), mine: false, people: [] },
      { ...option(opt(2), "Zumba", "", 8, 0), mine: false, people: [] },
    ],
    waiting: Array.from({ length: 58 }, (_, index) => ({ id: `w${index}`, name: `Orang ${index}`, department: "" })),
    ...over,
  });
  const drawOne = (one: ChoiceResult) => render(<ToastProvider><PanitiaApiContext.Provider value={api()}><ChoiceResultScreen result={one} now="2027-01-04T10:00:00+07:00" /></PanitiaApiContext.Provider></ToastProvider>);

  it("is switched off at once, and on again without a notification unless asked", async () => {
    const fetchMock = mockFetch(
      { body: { ok: true, data: { result: sport({ active: false }) } } },
      { body: { ok: true, data: { result: sport(), notified: 58 } } },
    );
    drawOne(sport());
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: "Tampil untuk peserta" })); });
    expect(sentJson(fetchMock)).toEqual({ action: "nonaktif" });
    expect(await screen.findByText("Nonaktif")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Tampil untuk peserta" }));
    const notify = screen.getByRole("switch", { name: "Kirim notifikasi" });
    expect(notify.getAttribute("aria-checked")).toBe("false");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(notify);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Aktifkan dan kirim notifikasi" })); });
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ action: "aktif", notify: true });
    expect(await screen.findByText("Notifikasi terkirim ke 58 orang")).toBeTruthy();
  });

  it("offers no quota or switch before the migration", () => {
    drawOne(sport({ editable: false }));
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("link", { name: "Atur kuota" })).toBeNull();
  });

  describe("Atur kuota", () => {
    const drawQuota = (one: ChoiceResult) => render(<ToastProvider><QuotaScreen result={one} now="2027-01-04T10:00:00+07:00" /></ToastProvider>);
    const field = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;

    it("shows how the places add up to the total, and saves everything at once", async () => {
      const fetchMock = mockFetch({ body: { ok: true, data: { result: sport() } } });
      drawQuota(sport());
      expect(field("Total tempat").value).toBe("58");
      expect(screen.getByText("Kuota terbagi pas, 58 dari 58.")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Kurangi Zumba" }));
      expect(screen.getByText("Kuota terbagi 57 dari 58. Masih 1 orang yang belum kebagian tempat.")).toBeTruthy();
      fireEvent.change(field("Total tempat"), { target: { value: "60" } });
      fireEvent.change(field("Kuota Zumba"), { target: { value: "12" } });
      expect(screen.getByText("Kuota terbagi 62 untuk 60 orang, lebih 2 tempat.")).toBeTruthy();
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Simpan" })); });
      expect(fetchMock.mock.calls[0][0]).toBe(mainWamApi.choiceManage(MENU));
      expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
      expect(sentJson(fetchMock)).toEqual({ total: 60, closesAt: "2027-01-06T11:00:00.000Z", options: [
        { id: opt(1), label: "Jalan pagi", detail: "", stock: 50 }, { id: opt(2), label: "Zumba", detail: "", stock: 12 },
      ] });
      expect(replace).toHaveBeenCalledWith(mainWamPath.choiceManage(MENU));
    });

    it("does not save a quota below the people who already chose it", async () => {
      const fetchMock = mockFetch();
      drawQuota(sport({ answered: 5, options: [{ ...option(opt(1), "Jalan pagi", "", 50, 0), mine: false, people: [] }, { ...option(opt(2), "Zumba", "", 8, 5), mine: false, people: [] }] }));
      fireEvent.change(field("Kuota Zumba"), { target: { value: "3" } });
      fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
      expect(screen.getByText("Sudah dipilih 5 orang, jadi kuotanya paling sedikit 5.")).toBeTruthy();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
