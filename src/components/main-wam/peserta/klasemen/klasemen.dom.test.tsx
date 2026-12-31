import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { EMPTY_SCORES, type DetailedStanding, type GroupStanding } from "@/lib/main-wam/klasemen";
import { TeamPhotosProvider } from "@/components/main-wam/ui";
import { membersByName } from "./AsalPoin";
import { KlasemenScreen, rankedStandings } from "./KlasemenScreen";

/* Klasemen WAM: a kelompok row opens where its points come from and what each member brought (owner, 31 Dec 2026). */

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

/** A kelompok's row in the full list (the top 3 also have a podium step). */
const rowOf = (name: RegExp) => within(screen.getByRole("list", { name: "Peringkat semua kelompok" })).getByRole("button", { name });

describe("Klasemen WAM", () => {
  it("makes every kelompok row a button and opens a sheet with its sources and, without the points per person, its members by name", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={groups} myGroupId={null} photos={{ p1: "https://example.test/rani.jpg" }} />);
    expect(screen.queryByRole("dialog", { name: "OPUS" })).toBeNull();
    const row = rowOf(/OPUS/);
    expect(row.getAttribute("type")).toBe("button");
    expect(row.getAttribute("aria-haspopup")).toBe("dialog");
    // Still the ranking: place, name and total in the button's name.
    expect(row.getAttribute("aria-label")).toBe("Peringkat 1, OPUS, 40 poin. Lihat asal poin");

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
    // No points per person, roles or MBTI among the members, and no row in it is pressable.
    expect(people.textContent).not.toMatch(/poin|Peran|MBTI/);
    expect(within(people).queryByRole("button")).toBeNull();
  });

  it("closes the sheet with its close button and opens another kelompok's members", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={groups} myGroupId={null} />);
    fireEvent.click(rowOf(/OPUS/));
    fireEvent.click(within(screen.getByRole("dialog", { name: "OPUS" })).getByRole("button", { name: /tutup|close/i }));
    expect(screen.queryByRole("dialog", { name: "OPUS" })).toBeNull();
    fireEvent.click(rowOf(/HAIKU/));
    const sheet = screen.getByRole("dialog", { name: "HAIKU" });
    expect(sheet.textContent).toContain("Sari");
    expect(sheet.textContent).not.toContain("Rani");
  });

  const six: GroupStanding[] = ["OPUS", "HAIKU", "CARBON", "NEON", "ASTRA", "LUNA"].map((name, index) => ({
    id: `t${index + 1}`, number: index + 1, name, members: [{ id: `m${index + 1}`, name: `Rani ${index + 1}`, department: "" }],
    scores: { ...EMPTY_SCORES, misi: [30, 50, 10, 50, 5, 0][index] },
  }));

  it("puts the top 3 on a podium in rank order and lists all 6 kelompok under it, every one a button to the members", () => {
    const { container } = render(<KlasemenScreen canPeek={false} revealed groups={six} myGroupId={null} />);
    const podium = screen.getByRole("list", { name: "Tiga besar" });
    const steps = within(podium).getAllByRole("button");
    // HAIKU and NEON tie at 50: both 1st (kelompok order), OPUS 3rd; the next place after a tie skips.
    expect(steps.map(step => step.getAttribute("aria-label"))).toEqual([
      "Peringkat 1, HAIKU, 50 poin. Lihat asal poin",
      "Peringkat 1, NEON, 50 poin. Lihat asal poin",
      "Peringkat 3, OPUS, 30 poin. Lihat asal poin",
    ]);
    // 2nd left, 1st centre, 3rd right: the grid slots, not the DOM order.
    const slots = within(podium).getAllByRole("listitem").map(item => item.className);
    expect(slots[0]).toMatch(/slot1/);
    expect(slots[1]).toMatch(/slot2/);
    expect(slots[2]).toMatch(/slot3/);
    expect(container.querySelectorAll("svg.lucide-trophy").length).toBeGreaterThan(0);

    const table = screen.getByRole("list", { name: "Peringkat semua kelompok" });
    const rows = within(table).getAllByRole("button");
    expect(rows.map(row => row.getAttribute("aria-label"))).toEqual([
      "Peringkat 1, HAIKU, 50 poin. Lihat asal poin",
      "Peringkat 1, NEON, 50 poin. Lihat asal poin",
      "Peringkat 3, OPUS, 30 poin. Lihat asal poin",
      "Peringkat 4, CARBON, 10 poin. Lihat asal poin",
      "Peringkat 5, ASTRA, 5 poin. Lihat asal poin",
      "Peringkat 6, LUNA, 0 poin. Lihat asal poin",
    ]);
    for (const button of [...steps, ...rows]) {
      expect(button.getAttribute("type")).toBe("button");
      expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    }
    fireEvent.click(rows[4]);
    expect(within(screen.getByRole("dialog", { name: "ASTRA" })).getByText("Rani 5")).toBeTruthy();
    fireEvent.click(steps[0]);
    expect(within(screen.getByRole("dialog", { name: "HAIKU" })).getByText("Rani 2")).toBeTruthy();
  });

  it("marks the viewer's own kelompok in the list, in words, and only that one", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={six} myGroupId="t4" />);
    expect(rowOf(/kelompokmu/).getAttribute("aria-label")).toBe("Peringkat 1, NEON, kelompokmu, 50 poin. Lihat asal poin");
    expect(screen.getAllByText("Kelompokmu")).toHaveLength(1);
  });

  it("shows the kelompok's picture, or its own photo once it has one, and never its number next to the place", () => {
    render(<TeamPhotosProvider photos={{ 5: "/foto/astra?v=2" }}><KlasemenScreen canPeek={false} revealed groups={six} myGroupId={null} /></TeamPhotosProvider>);
    expect(rowOf(/ASTRA/).textContent).toBe("5ASTRA5");
    const sources = (name: RegExp) => [...rowOf(name).querySelectorAll("img")].map(img => img.getAttribute("src"));
    // The photo lies over the standard picture, which stays in its place while the photo loads or fails.
    expect(sources(/ASTRA/)).toEqual(["/wam/tim/astra.webp", "/foto/astra?v=2"]);
    expect(sources(/LUNA/)).toEqual(["/wam/tim/luna.webp"]);
    const first = within(screen.getByRole("list", { name: "Tiga besar" })).getAllByRole("button")[1];
    expect(first.textContent).toBe("NEON50 poin1");
  });

  it("shows the panitia's adjustment in the rapor only when there is one, so the rows add up to the total", () => {
    const adjusted = six.map(group => group.id === "t1" ? { ...group, scores: { ...group.scores, adjustment: -20 } } : group);
    const { rerender } = render(<KlasemenScreen canPeek={false} revealed groups={six} myGroupId="t1" />);
    const rapor = () => screen.getByRole("region", { name: "Rapor OPUS" });
    expect(within(rapor()).queryByText("Penyesuaian panitia")).toBeNull();
    rerender(<KlasemenScreen canPeek={false} revealed groups={adjusted} myGroupId="t1" />);
    expect(within(rapor()).getByText("Penyesuaian panitia").nextElementSibling?.textContent).toBe("-20");
    const sum = within(rapor()).getAllByRole("definition").reduce((total, item) => total + Number(item.textContent), 0);
    expect(sum).toBe(10);
  });

  it("shows no podium and no place while every kelompok is at 0", () => {
    const zero = six.map(group => ({ ...group, scores: EMPTY_SCORES }));
    expect(rankedStandings(zero).map(group => group.rank)).toEqual([null, null, null, null, null, null]);
    render(<KlasemenScreen canPeek={false} revealed groups={zero} myGroupId={null} />);
    expect(screen.getByText("Belum ada poin")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Tiga besar" })).toBeNull();
    const rows = within(screen.getByRole("list", { name: "Daftar kelompok" })).getAllByRole("button");
    expect(rows.map(row => row.getAttribute("aria-label"))).toEqual(six.map(group => `${group.name}, 0 poin. Lihat asal poin`));
    expect(screen.queryByText(/Peringkat/)).toBeNull();
  });

  /** OPUS: 100 together and 90 + 30 alone by three people, so 30 + 10; the panitia took 5 away. */
  const explained: DetailedStanding = {
    ...groups[0], scores: { ...EMPTY_SCORES, bingo: 100, gts: 30, momen: 10, adjustment: -5 },
    detail: { members: 3, misiTogether: 0, sums: { gts: 90, misi: 0, momen: 30, karbon: 0 }, people: { p1: { gts: 90, momen: 10 }, p3: { momen: 20 } } },
  };
  const amounts = (root: HTMLElement) => within(root).getAllByRole("definition").map(item => Number(item.textContent));

  it("explains the total: what counts in full, what is divided by the members, and what each of them brought", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={[explained]} myGroupId={null} />);
    fireEvent.click(rowOf(/OPUS/));
    const sheet = screen.getByRole("dialog", { name: "OPUS" });
    expect(sheet.textContent).toContain("135poin total");
    // Only sources with points, and they add up to the total.
    expect(within(sheet).getAllByRole("term").map(item => item.textContent)).toEqual(["BNS Bingo Thriller", "Games on Board90 poin : 3 orang", "Momen30 poin : 3 orang", "Penyesuaian panitia"]);
    expect(amounts(sheet)).toEqual([100, 30, 10, -5]);
    expect(amounts(sheet).reduce((sum, value) => sum + value, 0)).toBe(135);
    // Most first; who has nothing yet is last, in words.
    expect(within(within(sheet).getByRole("list", { name: "Sumbangan anggota OPUS" })).getAllByRole("listitem").map(item => item.textContent)).toEqual([
      expect.stringContaining("RaniPemasaranGames on Board 90, Momen 10+33,3dari 100 poin"),
      expect.stringContaining("WulanKeuanganMomen 20+6,7dari 20 poin"),
      expect.stringContaining("bimaBelum ada poin"),
    ]);
  });

  it("shows the same parts in the rapor, with a button to what each member brought only where that may be seen", () => {
    const { rerender } = render(<KlasemenScreen canPeek={false} revealed groups={[explained]} myGroupId="g1" />);
    const rapor = screen.getByRole("region", { name: "Rapor OPUS" });
    expect(amounts(rapor).reduce((sum, value) => sum + value, 0)).toBe(135);
    fireEvent.click(within(rapor).getByRole("button", { name: "Lihat sumbangan anggota" }));
    const sheet = screen.getByRole("dialog", { name: "OPUS" });
    expect(within(sheet).getByText("Sumbangan anggota")).toBeTruthy();
    // The rapor already shows the sources, so they are not said twice.
    expect(within(sheet).queryAllByRole("definition")).toHaveLength(0);
    rerender(<KlasemenScreen canPeek={false} revealed groups={[{ ...explained, detail: { ...explained.detail!, people: undefined } }]} myGroupId="g1" />);
    expect(screen.queryByRole("button", { name: "Lihat sumbangan anggota" })).toBeNull();
    expect(document.body.textContent).not.toContain("dari 100 poin");
  });

  it("sorts members by name regardless of case", () => {
    expect(membersByName(groups[0].members).map(member => member.name)).toEqual(["bima", "Rani", "Wulan"]);
  });

  it("shows a peserta only the empty state while the ranking is closed, whatever it is handed, with no word about when it opens", () => {
    render(<KlasemenScreen canPeek={false} revealed={false} groups={six} myGroupId="t1" />);
    // The title alone: no word about when it opens (owner, 26 Dec 2026).
    expect(document.body.textContent).toBe("Klasemen belum dibuka");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("keeps the whole Klasemen for BOD and Panitia while the ranking is closed, with no note about it", () => {
    const { container, rerender } = render(<KlasemenScreen canPeek revealed={false} groups={six} myGroupId="t1" />);
    const closed = container.textContent;
    expect(screen.getByRole("list", { name: "Peringkat semua kelompok" })).toBeTruthy();
    rerender(<KlasemenScreen canPeek revealed groups={six} myGroupId="t1" />);
    expect(container.textContent).toBe(closed);
  });
});
