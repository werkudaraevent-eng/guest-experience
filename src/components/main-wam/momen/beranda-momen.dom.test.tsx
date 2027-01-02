import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetPhotographerSeen, markPhotographerSeen } from "@/components/main-wam/fotografer/PhotographerNewsLine";
import { LangProvider } from "@/components/main-wam/i18n";
import type { PhotographerNews } from "@/lib/main-wam/fotografer/types";
import { mainWamPath } from "@/lib/routes";
import { MomenCard } from "./BerandaMomen";
import { MozaikPart } from "./BerandaMozaik";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/wam/acara" }));

afterEach(cleanup);

const summary = { columns: 2, rows: 1, cells: "ab", filledCells: [0], filled: 1, total: 2, mine: 1, migrated: true };
const card = (withMosaic: boolean) => render(<LangProvider lang="id">
  <MomenCard photos={[]} sub="Belum ada foto" runner={false} mosaic={withMosaic ? <MozaikPart summary={summary} title="Mozaik WAM 2026" filled="1" rest="dari 2 foto" /> : null} />
</LangProvider>);

describe("Kartu Momen di Beranda", () => {
  it("one card, three places to tap: Momen, Buat posting and the Mozaik, none inside another", () => {
    const { container } = card(true);
    expect(container.querySelectorAll("article")).toHaveLength(1);
    const links = screen.getAllByRole("link");
    expect(links.map(link => link.getAttribute("href"))).toEqual([mainWamPath.moments(), mainWamPath.camera(), mainWamPath.mosaic()]);
    expect(links.some(link => link.querySelector("a"))).toBe(false);
    expect(links[2].textContent).toContain("Mozaik WAM 2026");
  });

  it("without the mosaic (module off, not ready, Navigator) only Momen and Buat posting are left", () => {
    card(false);
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});

describe("the photographers' new photos, in the Momen card (owner, 2 Jan 2027)", () => {
  const news: PhotographerNews = { count: 24, more: false, thumbs: ["https://x/1.jpg", "https://x/2.jpg"], newest: "2027-01-05T03:00:00.000Z" };
  const withNews = (fotografer: PhotographerNews | null) => render(<LangProvider lang="id"><MomenCard photos={[]} sub="Belum ada foto" runner={false} fotografer={fotografer} /></LangProvider>);
  beforeEach(() => forgetPhotographerSeen());

  it("says how many inside the card, with a link of its own straight to the Fotografer tab", () => {
    const { container } = withNews(news);
    const line = within(container.querySelector("article")!).getByRole("region", { name: "24 foto baru dari fotografer" });
    expect(within(line).getByRole("link", { name: "Lihat foto dari fotografer" }).getAttribute("href")).toMatch(/\/momen\/galeri\?tab=fotografer$/);
    expect(screen.getAllByRole("link").some(link => link.querySelector("a"))).toBe(false);
  });

  it("says 99+ when there are more, and nothing when there are none", () => {
    withNews({ ...news, count: 99, more: true });
    expect(screen.getByText("99+ foto baru dari fotografer")).toBeTruthy();
    cleanup();
    withNews(null);
    expect(screen.queryByText(/dari fotografer/)).toBeNull();
  });

  it("goes as soon as the tab was opened, also from a Beranda kept from before, and comes back for a later photo", () => {
    withNews(news);
    act(() => markPhotographerSeen("2027-01-05T03:00:01.000Z"));
    expect(screen.queryByText(/dari fotografer/)).toBeNull();
    expect(document.cookie).toContain(`mw_foto_fotografer=${Date.parse("2027-01-05T03:00:01.000Z")}`);
    cleanup();
    withNews({ ...news, count: 1, newest: "2027-01-05T04:00:00.000Z" });
    expect(screen.getByText("1 foto baru dari fotografer")).toBeTruthy();
  });
});
