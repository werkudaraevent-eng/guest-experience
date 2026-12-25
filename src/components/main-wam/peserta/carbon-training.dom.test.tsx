import axe from "axe-core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { CARBON_FACTORS } from "@/lib/main-wam/panitia/carbon";
import { CARBON_GUIDE_SLUG } from "@/lib/main-wam/peserta/carbon-training";
import { sampleCarbonModel } from "@/lib/main-wam/peserta/sample";
import { setActiveLang } from "@/lib/main-wam/i18n";
import { LangProvider } from "@/components/main-wam/i18n";
import { ActionsSlotContext } from "@/components/main-wam/shell/ShellSlots";
import { mainWamPath } from "@/lib/routes";
import { CarbonScreen } from "./karbon/CarbonScreen";
import { requestTour, takeTourRequest } from "./karbon/tour-state";
import { CarbonGuideScreen } from "./panduan/CarbonGuide";
import { GuidesScreen } from "./panduan/GuidesScreen";
import { HelpScreen } from "./saya/HelpScreen";

/* KONTRAK 44: Panduan Jejak karbon (one page) and the tour it opens on the Jejak karbon screen. */

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push, refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026"); takeTourRequest(); push.mockClear(); });
afterEach(() => { cleanup(); setActiveLang("id"); vi.unstubAllGlobals(); });

const NOW = "2027-01-04T21:00:00+07:00";
const model = (over: Partial<Parameters<typeof sampleCarbonModel>[0]> = {}) => sampleCarbonModel({ now: NOW, ...over });
const next = () => fireEvent.click(screen.getByRole("button", { name: /^(Berikutnya|Next)$/ }));

async function violations(): Promise<string[]> {
  const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.html.slice(0, 160)).join(" | ")}`);
}

describe("Panduan Jejak karbon (one page)", () => {
  it("is one page in reading order: what it is, how to fill it in, how it is counted, small steps, questions, the catalogue", () => {
    render(<CarbonGuideScreen />);
    expect(screen.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent)).toEqual(["Apa itu jejak karbon", "Cara mengisi", "Cara angkamu dihitung", "Langkah kecil", "Pertanyaan umum", "Katalog emisi"]);
    expect(screen.getByText(/bukan nilai, dan tidak ada yang dibayar/)).toBeTruthy();
  });

  it("the steps use the screen's own words, and lead to Bantuan", () => {
    render(<CarbonGuideScreen />);
    const steps = screen.getByRole("region", { name: "Cara mengisi" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(4);
    for (const word of ["Botol plastik", "Laptop", "Isi daya HP", "Berangkat sendiri", "Ikut rombongan", "Ketuk Simpan"]) expect(steps.textContent, word).toContain(word);
    expect(screen.getByRole("link", { name: "Buka Bantuan" }).getAttribute("href")).toBe(mainWamPath.help);
  });

  it("the worked example is the calculation's own: every line, the total and the own trip, in Indonesian style", () => {
    const f = CARBON_FACTORS;
    const id = (value: number) => String(value).replace(".", ",");
    render(<CarbonGuideScreen />);
    const text = screen.getByRole("region", { name: "Cara angkamu dihitung" }).textContent ?? "";
    expect(text).toContain(`3 malam × ${id(f.hotelPerKamarMalam)} kg, dibagi 2 penghuni${Math.round((3 * f.hotelPerKamarMalam) / 2)} kg`);
    expect(text).toContain(`Kereta 1.040 km × ${id(f.keretaPerPenumpangKm)} kg${Math.round(1040 * f.keretaPerPenumpangKm)} kg`);
    expect(text).toContain(`8 porsi × ${id(f.makanPerPorsi)} kg${Math.round(8 * f.makanPerPorsi)} kg`);
    expect(text).toContain(`5 botol × ${id(f.botolPerBuah)} kg0,5 kg`);
    expect(text).toContain(`20 jam × ${id(f.laptopKwhPerJam)} kWh × ${id(f.listrikPerKwh)} kg${id(Math.round(20 * f.laptopKwhPerJam * f.listrikPerKwh * 10) / 10)} kg`);
    expect(text).toContain(`6 kali × ${id(f.hpKwhPerIsi)} kWh × ${id(f.listrikPerKwh)} kg0,1 kg`);
    expect(text).toContain("Jumlah127 kg");
    expect(text).toContain(`240 km × ${id(f.mobilPerKm)} kg menjadi ${Math.round(240 * f.mobilPerKm)} kg`);
  });

  it("questions fold open one by one; the answers are hidden until tapped", () => {
    render(<CarbonGuideScreen />);
    const question = screen.getByRole("button", { name: /Kenapa angkaku beda dengan temanku/ });
    const answer = screen.getByText(/Beda angka bukan beda nilai/);
    expect(question.getAttribute("aria-expanded")).toBe("false");
    expect(answer.closest("[hidden]")).not.toBeNull();
    fireEvent.click(question);
    expect(question.getAttribute("aria-expanded")).toBe("true");
    expect(answer.closest("[hidden]")).toBeNull();
    expect(screen.getAllByRole("button").filter(button => button.hasAttribute("aria-expanded"))).toHaveLength(6);
  });

  it("Katalog emisi: closed at first; every factor with its unit, sources that open safely, Perlu dicek, no offsetting", () => {
    render(<CarbonGuideScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Lihat 13 faktor emisi" }));
    const rows = within(screen.getByRole("list", { name: "Faktor emisi (kg CO₂e)" })).getAllByRole("listitem");
    expect(rows).toHaveLength(13);
    expect(rows[0].textContent).toBe("Keretakg per penumpang-km0,0164");
    expect(rows[6].textContent).toContain("62,7");
    const catalogue = screen.getByRole("region", { name: "Katalog emisi" });
    const sources = within(catalogue).getAllByRole("link");
    expect(sources.length).toBeGreaterThan(0);
    for (const link of sources) { expect(link.getAttribute("href")).toMatch(/^https:/); expect(link.getAttribute("rel")).toContain("noopener"); }
    expect(within(catalogue).getByText("Perlu dicek")).toBeTruthy();
    expect(within(catalogue).getByText(/tanpa penebusan, pohon, atau kontribusi/)).toBeTruthy();
  });

  it("Tunjukkan di layar opens Jejak karbon with its tour", () => {
    render(<CarbonGuideScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Tunjukkan di layar" }));
    expect(push).toHaveBeenCalledWith(mainWamPath.carbon());
    cleanup();
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(screen.getByRole("region", { name: "Tur Jejak karbon" })).toBeTruthy();
  });

  it("English: the same page, English words and decimal points", () => {
    render(<LangProvider lang="en"><CarbonGuideScreen /></LangProvider>);
    expect(screen.getByRole("heading", { level: 2, name: "How to fill it in" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "How your number is counted" }).textContent).toContain("20 hours × 0.032 kWh × 0.87 kg");
  });

  it("no text shows a raw {variable}, and axe is clean in both languages", async () => {
    for (const lang of ["id", "en"] as const) {
      const { container } = render(<LangProvider lang={lang}><CarbonGuideScreen /></LangProvider>);
      expect(container.textContent).not.toMatch(/[{}]/);
      expect(await violations()).toEqual([]);
      cleanup();
    }
  });
});

describe("Panduan list, Bantuan and the Jejak karbon screen link to it", () => {
  it("the Panduan list shows the training first, with an icon, a one-line description and the topic's address", () => {
    render(<GuidesScreen migrated guides={[]} since="10.00" carbonTraining />);
    const row = screen.getByRole("link", { name: /Jejak karbon/ });
    expect(row.getAttribute("href")).toBe(mainWamPath.guide(CARBON_GUIDE_SLUG));
    expect(row.textContent).toContain("Cara mengisi dan cara angkamu dihitung");
    expect(row.querySelector("svg")).toBeTruthy();
    expect(screen.queryByText("Belum ada panduan")).toBeNull();
  });

  it("with the module off the list has no training", () => {
    render(<GuidesScreen migrated guides={[]} since="10.00" />);
    expect(screen.queryByRole("link", { name: /Jejak karbon/ })).toBeNull();
  });

  it("Panduan dan bantuan lists it first among the guides when the module is on", () => {
    render(<HelpScreen help={null} karbon />);
    expect(screen.getByRole("link", { name: /^Jejak karbon/ }).getAttribute("href")).toBe(mainWamPath.guide(CARBON_GUIDE_SLUG));
    cleanup();
    render(<HelpScreen help={null} />);
    expect(screen.queryByRole("link", { name: /^Jejak karbon/ })).toBeNull();
  });

  it("the Jejak karbon screen has Panduan in its top bar", () => {
    const slot = document.body.appendChild(document.createElement("div"));
    render(<ActionsSlotContext.Provider value={slot}><CarbonScreen model={model()} /></ActionsSlotContext.Provider>);
    expect(within(slot).getByRole("link", { name: "Panduan" }).getAttribute("href")).toBe(mainWamPath.guide(CARBON_GUIDE_SLUG));
    cleanup();
    slot.remove();
  });
});

describe("Tur Jejak karbon", () => {
  const tour = () => screen.queryByRole("region", { name: "Tur Jejak karbon" });

  it("never starts by itself; asked for from the guide it shows once: three stops, each ringing its part, ending with Selesai", () => {
    const quiet = render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeNull();
    quiet.unmount();

    requestTour();
    const { container, unmount } = render(<CarbonScreen model={model()} tour="auto" />);
    const ringed = () => [...container.querySelectorAll("[data-tour-on]")].map(element => element.getAttribute("data-tour"));
    expect(within(tour()!).getAllByText("1 dari 3").length).toBeGreaterThan(0);
    expect(within(tour()!).getByRole("heading", { name: "Ini angka kamu" })).toBeTruthy();
    expect(ringed()).toEqual(["angka"]);
    next();
    expect(within(tour()!).getByRole("heading", { name: "Ini yang kamu isi" })).toBeTruthy();
    expect(ringed()).toEqual(["isi"]);
    next();
    expect(tour()!.textContent).toContain("Kamar, Perjalanan, dan Makan sudah terisi.");
    expect(ringed()).toEqual(["data"]);
    expect(screen.queryByRole("button", { name: "Berikutnya" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(tour()).toBeNull();
    expect(ringed()).toEqual([]);
    unmount();
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeNull();
  });

  it("can be skipped at any stop, with the button or Esc", () => {
    const first = render(<CarbonScreen model={model()} tour={0} />);
    next();
    fireEvent.click(screen.getByRole("button", { name: "Lewati tur" }));
    expect(tour()).toBeNull();
    first.unmount();
    render(<CarbonScreen model={model()} tour={0} />);
    fireEvent.keyDown(within(tour()!).getByRole("heading"), { key: "Escape" });
    expect(tour()).toBeNull();
  });

  it("with nothing counted yet there is nothing to show, so no tour", () => {
    requestTour();
    render(<CarbonScreen model={model({ data: null, overall: null })} tour="auto" />);
    expect(tour()).toBeNull();
  });

  it("a number starts at that stop (previews); off never shows it", () => {
    const view = render(<CarbonScreen model={model()} tour={2} />);
    expect(within(tour()!).getByRole("heading", { name: "Ini dari panitia" })).toBeTruthy();
    view.unmount();
    render(<CarbonScreen model={model()} tour="off" />);
    expect(tour()).toBeNull();
  });

  it("never blocks the form: it is not a dialog, and typing and Simpan work while it is open", () => {
    render(<CarbonScreen model={model()} tour={0} />);
    expect(tour()).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tour()!.closest("[aria-modal]")).toBeNull();
    const before = screen.getByRole("article").querySelector("[aria-live]")!.textContent;
    fireEvent.change(screen.getByRole("spinbutton", { name: "Botol plastik" }), { target: { value: "20" } });
    expect(screen.getByRole("article").querySelector("[aria-live]")!.textContent).not.toBe(before);
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("is keyboard and screen-reader friendly: a named region, its title takes focus, the buttons are reachable", () => {
    render(<CarbonScreen model={model()} tour={0} />);
    const card = tour()!;
    expect(card.tagName).toBe("SECTION");
    expect(document.activeElement).toBe(within(card).getByRole("heading", { name: "Ini angka kamu" }));
    next();
    expect(document.activeElement).toBe(within(tour()!).getByRole("heading", { name: "Ini yang kamu isi" }));
    for (const name of ["Lewati tur", "Berikutnya"]) expect(within(card).getByRole("button", { name }).getAttribute("tabindex")).not.toBe("-1");
  });

  it("under reduced motion the page does not scroll smoothly", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }));
    render(<CarbonScreen model={model()} tour={0} />);
    expect(scroll).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
  });

  it("English: the tour speaks English", () => {
    render(<LangProvider lang="en"><CarbonScreen model={model()} tour={0} /></LangProvider>);
    const card = screen.getByRole("region", { name: "Carbon footprint tour" });
    expect(within(card).getByRole("heading", { name: "This is your number" })).toBeTruthy();
    expect(within(card).getAllByText("1 of 3").length).toBeGreaterThan(0);
    fireEvent.click(within(card).getByRole("button", { name: "Next" }));
    expect(screen.getByRole("region", { name: "Carbon footprint tour" }).textContent).toContain("Then tap Save.");
  });

  it("axe is clean with the tour open", async () => {
    const view = render(<CarbonScreen model={model()} tour={0} />);
    expect(await violations()).toEqual([]);
    view.unmount();
    await act(async () => undefined);
  });
});
