import axe from "axe-core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { CARBON_FACTORS } from "@/lib/main-wam/panitia/carbon";
import { CARBON_GUIDE_SLUG, CARBON_TOUR_KEY, TRAINING_STEPS } from "@/lib/main-wam/peserta/carbon-training";
import { sampleCarbonModel } from "@/lib/main-wam/peserta/sample";
import { dictionaries, setActiveLang } from "@/lib/main-wam/i18n";
import { LangProvider } from "@/components/main-wam/i18n";
import { mainWamPath } from "@/lib/routes";
import { CarbonScreen } from "./karbon/CarbonScreen";
import { resetTour } from "./karbon/tour-state";
import { CarbonGuideScreen } from "./panduan/CarbonGuide";
import { GuidesScreen } from "./panduan/GuidesScreen";
import { HelpScreen } from "./saya/HelpScreen";

/* KONTRAK 44: the Jejak karbon training: the Panduan topic (nine screens) and the first-time tour on the Jejak karbon screen. */

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push, refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026"); window.localStorage.clear(); resetTour(); push.mockClear(); });
afterEach(() => { cleanup(); setActiveLang("id"); vi.unstubAllGlobals(); });

const NOW = "2027-01-04T21:00:00+07:00";
const model = (over: Partial<Parameters<typeof sampleCarbonModel>[0]> = {}) => sampleCarbonModel({ now: NOW, ...over });
const h2 = () => screen.getByRole("heading", { level: 2 }).textContent;
const next = () => fireEvent.click(screen.getByRole("button", { name: /^(Berikutnya|Next)$/ }));

async function violations(): Promise<string[]> {
  const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.html.slice(0, 160)).join(" | ")}`);
}

describe("Panduan: Jejak karbon (nine screens)", () => {
  it("starts at the first screen: one idea, no Sebelumnya, the progress said in words", () => {
    render(<CarbonGuideScreen />);
    expect(h2()).toBe("Apa itu jejak karbon");
    expect(screen.getAllByText("Bagian 1 dari 9").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Sebelumnya" })).toBeNull();
    expect(screen.getByText(/Tidak ada yang dibayar dan tidak ada yang disalahkan/)).toBeTruthy();
  });

  it("walks through all nine screens with Berikutnya and Sebelumnya; the last one opens Jejak karbon", () => {
    render(<CarbonGuideScreen />);
    for (let i = 1; i < TRAINING_STEPS.length; i += 1) { next(); expect(h2()).toBe(dictionaries.id[`karbonGuide.step.${TRAINING_STEPS[i]}`]); }
    expect(screen.queryByRole("button", { name: "Berikutnya" })).toBeNull();
    expect(screen.getByRole("link", { name: "Buka Jejak karbon" }).getAttribute("href")).toBe(mainWamPath.carbon());
    fireEvent.click(screen.getByRole("button", { name: "Sebelumnya" }));
    expect(h2()).toBe("Pertanyaan umum");
  });

  it("Semua bagian lists the nine and jumps to the one tapped", () => {
    render(<CarbonGuideScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Semua bagian" }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getAllByRole("button").filter(button => /^\d\./.test(button.textContent ?? "")).length).toBe(9);
    fireEvent.click(within(sheet).getByRole("button", { name: /Berangkat sendiri/ }));
    expect(h2()).toBe("Berangkat sendiri");
  });

  it("the numbers come from the calculation: factors and kilograms of the worked example, in Indonesian style", () => {
    const f = CARBON_FACTORS;
    const { container } = render(<CarbonGuideScreen initialStep={3} />);
    const text = container.textContent ?? "";
    expect(text).toContain(`5 botol × ${String(f.botolPerBuah).replace(".", ",")} kg`);
    expect(text).toContain("0,5 kg");
    expect(text).toContain(`20 jam × ${String(f.laptopKwhPerJam).replace(".", ",")} kWh × ${String(f.listrikPerKwh).replace(".", ",")} kg per kWh`);
    expect(text).toContain(`${(Math.round(20 * f.laptopKwhPerJam * f.listrikPerKwh * 10) / 10).toString().replace(".", ",")} kg`);
    expect(text).toContain(`6 kali isi × ${String(f.hpKwhPerIsi).replace(".", ",")} kWh`);
    // the screen's own words for the buttons and marks
    for (const word of ["Simpan", "Belum disimpan", "Botol plastik"]) expect(text, word).toContain(word);
    expect(text).toContain("Batasnya: Botol plastik sampai 50 botol, Laptop sampai 72 jam, Isi daya HP sampai 20 kali.");
  });

  it("the locked tiles show the event's own sums (train, room shared by two, meals)", () => {
    const f = CARBON_FACTORS;
    const { container } = render(<CarbonGuideScreen initialStep={2} />);
    const text = container.textContent ?? "";
    expect(text).toContain(`${Math.round(1040 * f.keretaPerPenumpangKm)} kg`);
    expect(text).toContain(`${Math.round((3 * f.hotelPerKamarMalam) / 2)} kg`);
    expect(text).toContain(`${Math.round(8 * f.makanPerPorsi)} kg`);
    expect(text).toContain("62,7");
    expect(text).toContain("Dari data acara");
    expect(screen.getByRole("link", { name: "Buka Bantuan" }).getAttribute("href")).toBe(mainWamPath.help);
  });

  it("Berangkat sendiri: the four steps use the real button names, the example counts both ways, and the way back is named", () => {
    const f = CARBON_FACTORS;
    const { container } = render(<CarbonGuideScreen initialStep={4} />);
    const text = container.textContent ?? "";
    for (const word of ["Berangkat sendiri?", "Pakai perjalanan ini", "Pulang-pergi", "Jarak sekali jalan", "Ikut rombongan", "Ubah"]) expect(text, word).toContain(word);
    expect(text).toContain(`240 km × ${String(f.mobilPerKm).replace(".", ",")} kg per km`);
    expect(text).toContain(`${Math.round(240 * f.mobilPerKm)} kg`);
    expect(text).toContain("1 sampai 3.000 km");
  });

  it("Detail keseluruhan and Katalog: four factors with their values, 13 in all", () => {
    const { container } = render(<CarbonGuideScreen initialStep={5} />);
    const text = container.textContent ?? "";
    expect(text).toContain("13 faktor");
    for (const value of ["0,0164", "0,21007", "1,9", "0,87"]) expect(text, value).toContain(value);
    expect(text).toContain("Perlu dicek");
  });

  it("Pertanyaan umum: the answers are hidden until their question is tapped", () => {
    render(<CarbonGuideScreen initialStep={7} />);
    const question = screen.getByRole("button", { name: /Kenapa angkaku beda dengan temanku/ });
    expect(question.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText(/Beda angka bukan beda nilai/).hasAttribute("hidden")).toBe(true);
    fireEvent.click(question);
    expect(question.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/Beda angka bukan beda nilai/).hasAttribute("hidden")).toBe(false);
    expect(screen.getAllByRole("button").filter(button => button.hasAttribute("aria-expanded")).length).toBe(5);
  });

  it("Cek pemahaman: three questions that reveal an answer, no score, and Lihat tur lagi forgets the tour and opens Jejak karbon", () => {
    window.localStorage.setItem(CARBON_TOUR_KEY, "1");
    const { container } = render(<CarbonGuideScreen initialStep={8} />);
    const questions = screen.getAllByRole("button").filter(button => button.hasAttribute("aria-expanded"));
    expect(questions.length).toBe(3);
    expect(container.textContent).not.toMatch(/skor|nilai:|poin|score|points/i);
    fireEvent.click(questions[1]);
    expect(screen.getByText(/Pilih Motor, lalu isi dari mana dan berapa km/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat tur lagi" }));
    expect(window.localStorage.getItem(CARBON_TOUR_KEY)).toBeNull();
    expect(push).toHaveBeenCalledWith(mainWamPath.carbon());
  });

  it("English: the same nine screens, English labels and decimal points", () => {
    const { container } = render(<LangProvider lang="en"><CarbonGuideScreen initialStep={3} /></LangProvider>);
    expect(h2()).toBe("What you fill in yourself");
    const text = container.textContent ?? "";
    expect(text).toContain("5 bottles × 0.1 kg");
    expect(text).toContain("0.5 kg");
    expect(text).toContain("Tap Save.");
    expect(text).toContain("Plastic bottles");
    expect(screen.getByRole("button", { name: "All parts" })).toBeTruthy();
  });

  it("no screen has a rule broken: axe is clean on each, in both languages", async () => {
    for (const lang of ["id", "en"] as const) for (let i = 0; i < TRAINING_STEPS.length; i += 1) {
      const view = render(<LangProvider lang={lang}><CarbonGuideScreen initialStep={i} /></LangProvider>);
      expect(await violations(), `${lang} ${TRAINING_STEPS[i]}`).toEqual([]);
      view.unmount();
    }
  });
});

describe("Panduan list, Bantuan and the Jejak karbon screen link to it", () => {
  it("the Panduan list shows the training first, with an icon, a one-line description and the topic's address", () => {
    render(<GuidesScreen migrated guides={[]} since="10.00" carbonTraining />);
    const row = screen.getByRole("link", { name: /Jejak karbon/ });
    expect(row.getAttribute("href")).toBe(mainWamPath.guide(CARBON_GUIDE_SLUG));
    expect(row.textContent).toContain("Cara membaca dan mengisi angkamu, langkah demi langkah");
    expect(row.querySelector("svg")).toBeTruthy();
    expect(screen.queryByText("Belum ada panduan")).toBeNull();
  });

  it("with the module off the list has no training", () => {
    render(<GuidesScreen migrated guides={[]} since="10.00" />);
    expect(screen.queryByRole("link", { name: /Jejak karbon/ })).toBeNull();
  });

  it("Bantuan names it in one line when the module is on", () => {
    render(<HelpScreen help={null} karbon />);
    expect(screen.getByRole("link", { name: "Buka panduan Jejak karbon" }).getAttribute("href")).toBe(mainWamPath.guide(CARBON_GUIDE_SLUG));
    cleanup();
    render(<HelpScreen help={null} />);
    expect(screen.queryByRole("link", { name: "Buka panduan Jejak karbon" })).toBeNull();
  });

  it("the Jejak karbon screen has a small Panduan link", () => {
    render(<CarbonScreen model={model()} />);
    expect(screen.getByRole("link", { name: "Panduan Jejak karbon" }).getAttribute("href")).toBe(mainWamPath.guide(CARBON_GUIDE_SLUG));
  });
});

describe("Tur Jejak karbon", () => {
  const tour = () => screen.queryByRole("region", { name: "Tur Jejak karbon" });

  it("opens once on a first visit: four stops, each ringing its part, ending with Selesai", () => {
    const { container } = render(<CarbonScreen model={model()} tour="auto" />);
    const card = tour()!;
    expect(card).toBeTruthy();
    expect(within(card).getAllByText("1 dari 4").length).toBeGreaterThan(0);
    expect(within(card).getByRole("heading", { name: "Ini angka kamu" })).toBeTruthy();
    expect(container.querySelector('[data-tour="angka"]')!.hasAttribute("data-tour-on")).toBe(true);
    expect(window.localStorage.getItem(CARBON_TOUR_KEY)).toBe("1");

    next();
    expect(within(tour()!).getByRole("heading", { name: "Ketuk ubin untuk mengisi" })).toBeTruthy();
    expect(tour()!.textContent).toContain("Perjalanan, Kamar, dan Makan sudah dari panitia. Botol plastik, Laptop, dan Isi daya HP kamu isi sendiri, lalu ketuk Simpan.");
    expect(container.querySelector('[data-tour="ubin"]')!.hasAttribute("data-tour-on")).toBe(true);
    expect(container.querySelector('[data-tour="angka"]')!.hasAttribute("data-tour-on")).toBe(false);

    next();
    expect(within(tour()!).getByRole("heading", { name: "Rincian menjelaskan angkanya" })).toBeTruthy();
    expect(container.querySelector('[data-tour="rincian"]')!.hasAttribute("data-tour-on")).toBe(true);

    next();
    expect(within(tour()!).getByRole("heading", { name: "Panduan lengkap di sini" })).toBeTruthy();
    expect(container.querySelector('[data-tour="panduan"]')!.hasAttribute("data-tour-on")).toBe(true);
    expect(screen.queryByRole("button", { name: "Berikutnya" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(tour()).toBeNull();
    expect(container.querySelector("[data-tour-on]")).toBeNull();
  });

  it("is not shown again once seen, on a new visit", () => {
    const first = render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeTruthy();
    first.unmount();
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeNull();
  });

  it("can be skipped at any stop, with the button or Esc, and then is not shown again", () => {
    const first = render(<CarbonScreen model={model()} tour="auto" />);
    next();
    fireEvent.click(screen.getByRole("button", { name: "Lewati tur" }));
    expect(tour()).toBeNull();
    first.unmount();
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeNull();

    resetTour();
    window.localStorage.clear();
    cleanup();
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeTruthy();
    fireEvent.keyDown(within(tour()!).getByRole("heading"), { key: "Escape" });
    expect(tour()).toBeNull();
  });

  it("starts again after Lihat tur lagi (the mark is forgotten)", () => {
    const first = render(<CarbonScreen model={model()} tour="auto" />);
    fireEvent.click(screen.getByRole("button", { name: "Lewati tur" }));
    first.unmount();
    resetTour();
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeTruthy();
  });

  it("never blocks the form: it is not a dialog, and typing and Simpan work while it is open", () => {
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(tour()).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tour()!.closest("[aria-modal]")).toBeNull();
    const before = screen.getByRole("article").querySelector("[aria-live]")!.textContent;
    fireEvent.change(screen.getByRole("spinbutton", { name: "Botol plastik" }), { target: { value: "20" } });
    expect(screen.getByRole("article").querySelector("[aria-live]")!.textContent).not.toBe(before);
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("with nothing counted yet there is no card or tiles: only the stop for the guide is shown", () => {
    render(<CarbonScreen model={model({ data: null, overall: null })} tour="auto" />);
    const card = tour()!;
    expect(within(card).getAllByText("1 dari 1").length).toBeGreaterThan(0);
    expect(within(card).getByRole("heading", { name: "Panduan lengkap di sini" })).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Selesai" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Panduan Jejak karbon" })).toBeTruthy();
  });

  it("with answers already saved it works the same", () => {
    render(<CarbonScreen model={model({ answer: { own: null, bottles: 6, laptopHours: 14, phoneCharges: 5, answeredAt: NOW } })} tour="auto" />);
    expect(within(tour()!).getByRole("heading", { name: "Ini angka kamu" })).toBeTruthy();
  });

  it("a number starts at that stop and writes nothing (previews); off never shows it", () => {
    const view = render(<CarbonScreen model={model()} tour={2} />);
    expect(within(tour()!).getByRole("heading", { name: "Rincian menjelaskan angkanya" })).toBeTruthy();
    expect(window.localStorage.getItem(CARBON_TOUR_KEY)).toBeNull();
    view.unmount();
    render(<CarbonScreen model={model()} tour="off" />);
    expect(tour()).toBeNull();
  });

  it("is keyboard and screen-reader friendly: a named region, its title takes focus, the buttons are reachable", () => {
    render(<CarbonScreen model={model()} tour="auto" />);
    const card = tour()!;
    expect(card.tagName).toBe("SECTION");
    expect(document.activeElement).toBe(within(card).getByRole("heading", { name: "Ini angka kamu" }));
    next();
    expect(document.activeElement).toBe(within(tour()!).getByRole("heading", { name: "Ketuk ubin untuk mengisi" }));
    for (const name of ["Lewati tur", "Berikutnya"]) expect(within(card).getByRole("button", { name }).getAttribute("tabindex")).not.toBe("-1");
  });

  it("under reduced motion the page does not scroll smoothly", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }));
    render(<CarbonScreen model={model()} tour="auto" />);
    expect(scroll).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
  });

  it("English: the tour speaks English", () => {
    render(<LangProvider lang="en"><CarbonScreen model={model()} tour="auto" /></LangProvider>);
    const card = screen.getByRole("region", { name: "Carbon footprint tour" });
    expect(within(card).getByRole("heading", { name: "This is your number" })).toBeTruthy();
    expect(within(card).getAllByText("1 of 4").length).toBeGreaterThan(0);
    fireEvent.click(within(card).getByRole("button", { name: "Next" }));
    expect(screen.getByRole("region", { name: "Carbon footprint tour" }).textContent).toContain("Travel, Room and Meals already come from the committee.");
  });

  it("axe is clean with the tour open, on a person with and without a count", async () => {
    const view = render(<CarbonScreen model={model()} tour="auto" />);
    expect(await violations()).toEqual([]);
    view.unmount();
    resetTour();
    render(<CarbonScreen model={model({ data: null, overall: null })} tour="auto" />);
    expect(await violations()).toEqual([]);
    await act(async () => undefined);
  });
});
