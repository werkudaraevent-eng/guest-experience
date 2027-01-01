import axe from "axe-core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { sampleCarbonAnswer, sampleCarbonModel, sampleCarbonOwnAnswer } from "@/lib/main-wam/peserta/sample";
import { samplePeople } from "@/lib/main-wam/sample";
import { setActiveLang } from "@/lib/main-wam/i18n";
import { LangProvider } from "@/components/main-wam/i18n";
import { mainWamApi } from "@/lib/routes";
import { CarbonScreen } from "./karbon/CarbonScreen";

/* Jejak karbon's calculator (24 Nov 2026, as Pra WAM's): typing, the sheet for one's own trip, validation, saving, closed, no storage. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026"); });
afterEach(() => { cleanup(); setActiveLang("id"); vi.unstubAllGlobals(); });

const NOW = "2027-01-04T21:00:00+07:00";
const model = (over: Partial<Parameters<typeof sampleCarbonModel>[0]> = {}) => sampleCarbonModel({ now: NOW, ...over });
const total = () => screen.getByRole("article").querySelector("[aria-live]")!.textContent;
const field = (name: RegExp | string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;

async function violations(): Promise<string[]> {
  const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.html.slice(0, 160)).join(" | ")}`);
}

/** The fetch the page calls to save: answers with the data it was sent. */
function stubSave(response: { ok: boolean; status?: number; body: unknown }) {
  const fetchMock = vi.fn(async () => ({ ok: response.ok, status: response.status ?? 200, json: async () => response.body }) as unknown as Response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Jejak karbon: kalkulator", () => {
  it("what the panitia added is one row under Dari data acara, only once there is something, and in the figure", () => {
    const { unmount } = render(<CarbonScreen model={model()} />);
    expect(screen.queryByText("Tambahan acara")).toBeNull();
    const before = Number.parseInt(total()!, 10);
    unmount();
    render(<CarbonScreen model={model({ data: { extra: { makan: 5, perjalanan: 3, sampah: 2 } } })} />);
    const row = screen.getByText("Tambahan acara").closest("div, button, li")!;
    expect(row.textContent).toContain("10 kg");
    expect(Number.parseInt(total()!, 10)).toBe(before + 10);
    expect(within(screen.getByRole("article")).getByText(/^Sampah/)).toBeTruthy();
  });


  it("the points note sits under Kamu isi with Admin's number; none without it or once answers are closed", () => {
    const { unmount } = render(<CarbonScreen model={model()} karbonPoints={30} />);
    const note = document.querySelector("[data-point-hint='karbon']")!;
    expect(note.textContent).toBe("+30 poin sekali saat kamu mengisi, tidak harus lengkap");
    expect(note.closest("form")!.querySelector("h2")!.textContent).toBe("Kamu isi");
    unmount();
    const plain = render(<CarbonScreen model={model()} />);
    expect(document.querySelector("[data-point-hint]")).toBeNull();
    plain.unmount();
    render(<CarbonScreen model={{ ...model(), open: false }} karbonPoints={30} />);
    expect(document.querySelector("[data-point-hint]")).toBeNull();
  });

  it("says the counts are a total for the whole WAM, and that plus adds to it; gone once answers are closed", () => {
    const text = "Total selama WAM. Nambah? Ketuk +";
    const { unmount } = render(<CarbonScreen model={model({ answer: { ...sampleCarbonAnswer, phoneCharges: 2 } })} />);
    const note = within(screen.getByRole("form", { name: "Kamu isi" })).getByText(text);
    expect(field("Isi daya HP").value).toBe("2");
    expect(field("Isi daya HP").getAttribute("aria-describedby")!.split(" ")).toContain(note.id);
    fireEvent.click(screen.getByRole("button", { name: "Tambah Isi daya HP" }));
    expect(field("Isi daya HP").value).toBe("3");
    unmount();
    render(<CarbonScreen model={{ ...model(), open: false }} />);
    expect(screen.queryByText(text)).toBeNull();
  });

  it("each thing in one place: what the person fills in (with Simpan under it), then what the event's data filled in", () => {
    const { container } = render(<CarbonScreen model={model()} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent)).toEqual(["Kamu isi", "Dari data acara"]);
    const form = screen.getByRole("form", { name: "Kamu isi" });
    for (const name of ["Botol plastik", "Laptop", "Isi daya HP"]) expect(field(name).value).toBe("");
    expect(within(form).getByRole("button", { name: /^Berangkat sendiri/ })).toBeTruthy();
    expect(within(form).getByRole("button", { name: "Simpan" })).toBeTruthy();
    const data = screen.getByRole("region", { name: "Dari data acara" });
    expect(data.textContent).toBe("Dari data acaraKamar3 malam, sekamar 3 orang63 kgPerjalananKereta 1.040 km · Shuttle 360 km28 kgMakan12 porsi23 kg");
    expect(within(data).queryByRole("button")).toBeNull();
    // Nothing is said twice, and nothing that explains is on this screen: that is the guide's.
    expect(container.textContent?.match(/Shuttle 360 km/g)).toHaveLength(1);
    expect(container.textContent).not.toMatch(/Langkah kecil|Katalog emisi|faktor/);
  });

  it("held, plus keeps counting until released, and the release is not one more tap; it stops at the limit", () => {
    vi.useFakeTimers();
    // One frame at a time, as a page draws between two counts.
    const wait = (ms: number) => { for (let passed = 0; passed < ms; passed += 45) act(() => { vi.advanceTimersByTime(45); }); };
    try {
      render(<CarbonScreen model={model()} />);
      const more = screen.getByRole("button", { name: "Tambah Laptop" });
      fireEvent.pointerDown(more);
      wait(450 + 90 * 4);
      fireEvent.pointerUp(more);
      fireEvent.click(more, { detail: 1 });
      expect(field("Laptop").value).toBe("5");
      wait(2000);
      expect(field("Laptop").value).toBe("5");
      fireEvent.pointerDown(more); fireEvent.pointerUp(more); fireEvent.click(more, { detail: 1 });
      expect(field("Laptop").value).toBe("6");
      fireEvent.pointerDown(more);
      wait(20_000);
      expect(field("Laptop").value).toBe("72");
    } finally { vi.useRealTimers(); }
  });

  it("every row has its picture in its source's colour, the same colour as in the bar whatever the order of size", () => {
    const { container } = render(<CarbonScreen model={model()} />);
    const icon = (words: string) => screen.getByText(words).closest("div, button, li")!.querySelector("[data-swatch]")?.getAttribute("data-swatch");
    expect(["Botol plastik", "Laptop", "Isi daya HP", "Kamar", "Makan"].map(icon)).toEqual(["3", "4", "4", "1", "3"]);
    for (const picture of container.querySelectorAll("[data-swatch]")) expect(picture.getAttribute("aria-hidden")).toBe("true");
  });

  it("minus and plus count in whole steps, from 0 to the limit; the number can be typed too", () => {
    render(<CarbonScreen model={model()} />);
    const less = screen.getByRole("button", { name: "Kurangi Isi daya HP" }) as HTMLButtonElement;
    const more = screen.getByRole("button", { name: "Tambah Isi daya HP" }) as HTMLButtonElement;
    expect(less.disabled).toBe(true);
    fireEvent.click(more); fireEvent.click(more);
    expect(field("Isi daya HP").value).toBe("2");
    fireEvent.click(less);
    expect(field("Isi daya HP").value).toBe("1");
    fireEvent.change(field("Isi daya HP"), { target: { value: "20" } });
    expect(more.disabled).toBe(true);
  });

  it("typing counts at once: the total on top and the tile follow, before anything is saved", () => {
    render(<CarbonScreen model={model()} />);
    const before = total();
    fireEvent.change(field("Botol plastik"), { target: { value: "20" } });
    expect(total()).not.toBe(before);
    expect(screen.getByText("botol · 2,0 kg")).toBeTruthy();
    expect(screen.getByText("Belum disimpan")).toBeTruthy();
    fireEvent.change(field("Botol plastik"), { target: { value: "" } });
    expect(total()).toBe(before);
  });

  it("the saved answer is shown filled in", () => {
    render(<CarbonScreen model={model({ answer: sampleCarbonAnswer })} />);
    expect(field("Botol plastik").value).toBe("6");
    expect(field("Laptop").value).toBe("14");
    expect(field("Isi daya HP").value).toBe("5");
    expect(screen.queryByText("Belum disimpan")).toBeNull();
  });

  it("over the limit: said in words (Maksimal 50 botol), and Simpan sends nothing", async () => {
    const fetchMock = stubSave({ ok: true, body: { ok: true, data: {} } });
    render(<CarbonScreen model={model()} />);
    fireEvent.change(field("Botol plastik"), { target: { value: "51" } });
    expect(screen.getByText("Maksimal 50 botol")).toBeTruthy();
    expect(field("Botol plastik").getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Berangkat sendiri opens a sheet; an incomplete trip is refused in words, a complete one replaces the group's trip", () => {
    render(<CarbonScreen model={model()} />);
    const before = total();
    fireEvent.click(screen.getByRole("button", { name: /^Berangkat sendiri/ }));
    const sheet = screen.getByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: "Pakai perjalanan ini" }));
    expect(within(sheet).getAllByText("Isi asal dan jarak 1–3.000 km.").length).toBeGreaterThan(0);
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Dari" }), { target: { value: "Magelang" } });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Mobil" }));
    fireEvent.change(within(sheet).getByRole("spinbutton", { name: /Jarak sekali jalan/ }), { target: { value: "410" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Pakai perjalanan ini" }));
    expect(total()).not.toBe(before);
    expect(screen.getByRole("button", { name: /^Berangkat sendiri/ }).textContent).toBe("Berangkat sendiriDari Magelang · Mobil 820 km172 kg");
    expect(screen.getByRole("region", { name: "Dari data acara" }).textContent).not.toContain("Perjalanan");
  });

  it("Ikut rombongan in the sheet takes the person back to the group's trip", () => {
    render(<CarbonScreen model={model({ answer: sampleCarbonOwnAnswer })} />);
    expect(screen.getByRole("button", { name: /^Berangkat sendiri/ }).textContent).toContain("Magelang");
    fireEvent.click(screen.getByRole("button", { name: /^Berangkat sendiri/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Ikut rombongan" }));
    expect(screen.getByRole("region", { name: "Dari data acara" }).textContent).toContain("Kereta 1.040 km");
  });

  it("Lainnya is not counted and says so", () => {
    render(<CarbonScreen model={model()} initialSheet />);
    const sheet = screen.getByRole("dialog");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Lainnya" }));
    expect(within(sheet).getByText(/Lainnya belum dihitung/)).toBeTruthy();
    expect(within(sheet).queryByRole("spinbutton")).toBeNull();
  });

  it("Simpan keeps it: PUT with the answer, waits, then 'Jejak karbon disimpan' state clears 'Belum disimpan'", async () => {
    const fetchMock = stubSave({ ok: true, body: { ok: true, data: { own: null, bottles: 3, laptopHours: 0, phoneCharges: 0, answeredAt: NOW }, message: "ok" } });
    render(<CarbonScreen model={model()} />);
    fireEvent.change(field("Botol plastik"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(mainWamApi.carbon);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ own: null, bottles: 3, laptopHours: 0, phoneCharges: 0 });
    await waitFor(() => expect(screen.queryByText("Belum disimpan")).toBeNull());
  });

  it("a failed save says why above the button and keeps what was typed", async () => {
    stubSave({ ok: false, status: 409, body: { ok: false, message: "Pengisian sudah ditutup." } });
    render(<CarbonScreen model={model()} />);
    fireEvent.change(field("Laptop"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Pengisian sudah ditutup.");
    expect(field("Laptop").value).toBe("8");
  });

  it("closed: the fields are read-only, no Simpan, and it says so", () => {
    render(<CarbonScreen model={model({ open: false, answer: sampleCarbonAnswer })} />);
    expect(screen.queryByRole("button", { name: "Simpan" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Berangkat sendiri/ })).toBeNull();
    expect(field("Botol plastik").disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Tambah Botol plastik" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Pengisian sudah ditutup.")).toBeTruthy();
  });

  it("without storage (before the system update): it still counts, Simpan is off and the reason is beside it", () => {
    render(<CarbonScreen model={model({ storage: "waiting" })} />);
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/menunggu pembaruan sistem/)).toBeTruthy();
    const before = total();
    fireEvent.change(field("Botol plastik"), { target: { value: "20" } });
    expect(total()).not.toBe(before);
  });

  it("a sample saves nothing: no request, still says it is a sample", async () => {
    const fetchMock = stubSave({ ok: true, body: { ok: true, data: {} } });
    render(<CarbonScreen model={model()} sample />);
    expect(screen.getByText("Contoh: isianmu tidak disimpan di tampilan ini.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("privacy: no other person's name anywhere on the page", () => {
    const { container } = render(<CarbonScreen model={model({ answer: sampleCarbonOwnAnswer })} overallOpen />);
    for (const person of Object.values(samplePeople)) expect(container.textContent, person.name).not.toContain(person.name);
  });

  it("no cut text: nothing on the page is clipped by ellipsis or nowrap, and a count's control drops under its words", () => {
    const { container } = render(<CarbonScreen model={model()} />);
    expect(container.querySelectorAll("form").length).toBe(1);
    // Text is never given a fixed single line: the stylesheet has no ellipsis or clamp (the kit's rule 15).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const cssText = require("node:fs").readFileSync(require("node:path").join(process.cwd(), "src/components/main-wam/peserta/karbon/karbon.module.css"), "utf8") as string;
    expect(cssText).not.toMatch(/text-overflow:\s*ellipsis|line-clamp/);
    expect(cssText).toMatch(/\.count\s*{[^}]*flex-wrap:\s*wrap/);
  });

  it("in English", () => {
    render(<LangProvider lang="en"><CarbonScreen model={model()} /></LangProvider>);
    expect(screen.getByRole("heading", { level: 2, name: "You fill in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Travelling on your own/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "From the event's data" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "More: Laptop use" })).toBeTruthy();
  });

  it("axe finds nothing to fix (page, sheet open, closed)", async () => {
    render(<CarbonScreen model={model({ answer: sampleCarbonOwnAnswer })} overallOpen />);
    expect(await violations()).toEqual([]);
    cleanup();
    render(<CarbonScreen model={model()} initialSheet />);
    expect(await violations()).toEqual([]);
    cleanup();
    render(<CarbonScreen model={model({ open: false })} />);
    expect(await violations()).toEqual([]);
  });
});
