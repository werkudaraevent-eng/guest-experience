import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { EMPTY_SCORES, type GroupStanding } from "@/lib/main-wam/klasemen";
import { KlasemenScreen, membersByName } from "./KlasemenScreen";

/* Klasemen WAM: a kelompok row opens a sheet with its members only (owner, 24 Dec 2026). */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/klasemen" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(cleanup);

const groups: GroupStanding[] = [
  { id: "g1", number: 1, name: "OPUS", scores: { ...EMPTY_SCORES, gts: 40 }, members: [
    { id: "p3", name: "Wulan", department: "Keuangan" },
    { id: "p1", name: "Rani", department: "Pemasaran" },
    { id: "p2", name: "bima", department: "" },
  ] },
  { id: "g2", number: 2, name: "HAIKU", scores: { ...EMPTY_SCORES, misi: 10 }, members: [{ id: "p4", name: "Sari", department: "Operasional" }] },
];

describe("Klasemen WAM", () => {
  it("makes every kelompok row a button and opens a sheet with its members by name, nothing else", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={groups} myGroupId={null} photos={{ p1: "https://example.test/rani.jpg" }} />);
    expect(screen.queryByRole("dialog", { name: "OPUS" })).toBeNull();
    const row = screen.getByRole("button", { name: /OPUS/ });
    expect(row.getAttribute("type")).toBe("button");
    expect(row.getAttribute("aria-haspopup")).toBe("dialog");
    // Still the ranking: total and score line on the row.
    expect(row.textContent).toContain("Spot 40");

    fireEvent.click(row);
    const sheet = screen.getByRole("dialog", { name: "OPUS" });
    expect(sheet.textContent).toContain("Kelompok 1 · 3 anggota");
    const people = within(sheet).getByRole("list", { name: "Anggota OPUS" });
    const items = within(people).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toContain("bima");
    expect(items[1].textContent).toContain("Rani");
    expect(items[1].textContent).toContain("Pemasaran");
    expect(items[2].textContent).toContain("Wulan");
    expect(items[1].querySelector("img")?.getAttribute("src")).toBe("https://example.test/rani.jpg");
    // Members only: no points, roles or MBTI in the sheet, and no row in it is pressable.
    expect(sheet.textContent).not.toMatch(/Spot|Misi|poin|Peran|MBTI/);
    expect(within(people).queryByRole("button")).toBeNull();
  });

  it("closes the sheet with its close button and opens another kelompok's members", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={groups} myGroupId={null} />);
    fireEvent.click(screen.getByRole("button", { name: /OPUS/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "OPUS" })).getByRole("button", { name: /tutup|close/i }));
    expect(screen.queryByRole("dialog", { name: "OPUS" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /HAIKU/ }));
    const sheet = screen.getByRole("dialog", { name: "HAIKU" });
    expect(sheet.textContent).toContain("Sari");
    expect(sheet.textContent).not.toContain("Rani");
  });

  it("sorts members by name regardless of case", () => {
    expect(membersByName(groups[0].members).map(member => member.name)).toEqual(["bima", "Rani", "Wulan"]);
  });

  it("shows no table and no rows while the Klasemen is closed", () => {
    render(<KlasemenScreen canPeek={false} revealed={false} groups={[]} myGroupId={null} />);
    expect(screen.queryByRole("button", { name: /OPUS/ })).toBeNull();
    expect(screen.getByText("Klasemen terkunci")).toBeTruthy();
  });
});
