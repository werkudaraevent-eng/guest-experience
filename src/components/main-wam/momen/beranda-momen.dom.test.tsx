import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LangProvider } from "@/components/main-wam/i18n";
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
