import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { mainWamPath } from "@/lib/routes";
import { DresscodeCard } from "../beranda/DresscodeCard";
import { DresscodeLink } from "../agenda/DresscodeLink";
import { DresscodeScreen } from "./DresscodeScreen";

/* Dresscode dan bawaan (locked prototype, 23 Des 2026): the menu, Beranda's card and Detail sesi's link. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }), usePathname: () => "/wam2026/dresscode" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(() => { cleanup(); window.location.hash = ""; });

const draw = (node: ReactNode, lang: "id" | "en" = "id") => render(<LangProvider lang={lang}>{node}</LangProvider>);

describe("Dresscode dan bawaan", () => {
  it("shows what to bring, the five activities with their chips, and Awarding Night's Wastra Couture with Do's and Don'ts", () => {
    draw(<DresscodeScreen />);
    expect(screen.getByText("Apa yang dipakai di tiap kegiatan, dan apa yang dibawa dari rumah.")).toBeTruthy();
    const days = screen.getByRole("region", { name: "Outfit highlights" });
    expect(within(days).getAllByRole("definition").map(item => item.textContent).filter((_, index) => index % 2 === 0)).toEqual(["Retro 90s", "Sporty, siap bertanding", "Wastra Couture", "Nuansa putih"]);
    expect(within(days).getByText(/outfit bebas: pilih yang paling nyaman untuk bergerak/)).toBeTruthy();
    const pack = screen.getByRole("region", { name: "Yang dibawa" });
    expect(within(pack).getByText("Face recognition KAI · paling lambat 29 Des")).toBeTruthy();
    expect(within(pack).getAllByRole("listitem")).toHaveLength(9);

    const chips = within(screen.getByRole("navigation", { name: "Kegiatan" })).getAllByRole("link");
    expect(chips.map(chip => chip.getAttribute("href"))).toEqual(["#jalan", "#karaoke", "#sport", "#tb", "#award"]);
    expect(chips[0].getAttribute("aria-current")).toBe("true");

    for (const title of ["Perjalanan", "Werkudara Got Talent: Karaoke Night", "Werkudara Got Talent: Gelanggang Nusantara", "Team building", "Wastra Couture Awarding Night"]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeTruthy();
    }
    expect(screen.getByText("Retro 90s, makin norak makin seru")).toBeTruthy();

    const award = screen.getByRole("region", { name: "Wastra Couture Awarding Night" });
    expect(award.id).toBe("award");
    expect(within(award).getByText("Wastra Couture · Wastra Goes Global")).toBeTruthy();
    expect(within(award).getAllByText("Do's")).toHaveLength(2);
    expect(within(award).getAllByText("Don'ts")).toHaveLength(2);
    expect(within(award).getByRole("heading", { level: 3, name: "Cara tampil" })).toBeTruthy();
    expect(within(award).getByRole("heading", { level: 3, name: "Hindari" })).toBeTruthy();
    // Deck photos: no AI note under Award Night; the four other activities carry it.
    expect(within(award).queryByText("Ilustrasi untuk inspirasi.")).toBeNull();
    expect(screen.getAllByText("Ilustrasi untuk inspirasi.")).toHaveLength(4);
  });

  it("gives every photo its alt text and size, and loads only the first one eagerly", () => {
    draw(<DresscodeScreen />);
    const images = Array.from(document.querySelectorAll("img"));
    expect(images.length).toBe(13);
    for (const image of images) {
      expect(image.getAttribute("alt")).toBeTruthy();
      expect(Number(image.getAttribute("width"))).toBeGreaterThan(0);
      expect(Number(image.getAttribute("height"))).toBeGreaterThan(0);
    }
    expect(images[0].getAttribute("loading")).toBe("eager");
    expect(images.slice(1).every(image => image.getAttribute("loading") === "lazy")).toBe(true);
  });

  it("lights the chip of the section in the address, and the one tapped", () => {
    window.location.hash = "#award";
    draw(<DresscodeScreen />);
    const nav = screen.getByRole("navigation", { name: "Kegiatan" });
    expect(within(nav).getByRole("link", { name: "Awarding Night" }).getAttribute("aria-current")).toBe("true");
    fireEvent.click(within(nav).getByRole("link", { name: "Karaoke" }));
    expect(within(nav).getByRole("link", { name: "Karaoke" }).getAttribute("aria-current")).toBe("true");
    expect(within(nav).getByRole("link", { name: "Awarding Night" }).getAttribute("aria-current")).toBeNull();
  });

  it("speaks English", () => {
    draw(<DresscodeScreen />, "en");
    expect(screen.getByRole("region", { name: "What to bring" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Werkudara Got Talent: Gelanggang Nusantara" })).toBeTruthy();
    expect(screen.getAllByText("Don't")).toHaveLength(2);
  });
});

describe("the ways into Dresscode dan bawaan", () => {
  it("Beranda's card leads to the menu", () => {
    draw(<DresscodeCard />);
    const card = screen.getByRole("link", { name: /Dresscode.*Retro 90s, sporty, Wastra Couture/ });
    expect(card.getAttribute("href")).toBe(mainWamPath.dresscode());
  });

  it("Detail sesi's link goes to the activity's section, or to the top when none matches", () => {
    draw(<DresscodeLink sessionTitle="Award Night" />);
    expect(screen.getByRole("link", { name: /Lihat contoh gaya/ }).getAttribute("href")).toBe("/wam2026/dresscode#award");
    cleanup();
    draw(<DresscodeLink sessionTitle="Pemaparan departemen" />);
    expect(screen.getByRole("link", { name: /Lihat contoh gaya/ }).getAttribute("href")).toBe("/wam2026/dresscode");
  });
});

describe("Dresscode photos (24 Dec 2026)", () => {
  it("each photo shows whole in its own shape and opens large, with previous, next and close", () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
    draw(<DresscodeScreen />);
    const tb = screen.getByRole("region", { name: "Team building" });
    const first = within(tb).getByRole("button", { name: "Perbesar foto 1 dari 2" });
    expect((first.closest("li") as HTMLElement).style.aspectRatio).toBe("600 / 800");
    fireEvent.click(first);
    const view = screen.getByRole("dialog");
    expect(within(view).getByText("1/2")).toBeTruthy();
    fireEvent.click(within(view).getByRole("button", { name: "Foto berikutnya" }));
    expect(within(view).getByText("2/2")).toBeTruthy();
    expect((within(view).getByRole("img") as HTMLImageElement).getAttribute("src")).toBe("/wam/dresscode/tb2.webp");
    fireEvent.click(within(view).getByRole("button", { name: "Tutup foto" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(tb).getByText("Outfit bebas")).toBeTruthy();
  });
});
