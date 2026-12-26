import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { EMPTY_SCORES, type GroupStanding } from "@/lib/main-wam/klasemen";
import { TeamPhotosProvider } from "@/components/main-wam/ui";
import { KlasemenScreen, membersByName, rankedStandings } from "./KlasemenScreen";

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

/** A kelompok's row in the full list (the top 3 also have a podium step). */
const rowOf = (name: RegExp) => within(screen.getByRole("list", { name: "Peringkat semua kelompok" })).getByRole("button", { name });

describe("Klasemen WAM", () => {
  it("makes every kelompok row a button and opens a sheet with its members by name, nothing else", () => {
    render(<KlasemenScreen canPeek={false} revealed groups={groups} myGroupId={null} photos={{ p1: "https://example.test/rani.jpg" }} />);
    expect(screen.queryByRole("dialog", { name: "OPUS" })).toBeNull();
    const row = rowOf(/OPUS/);
    expect(row.getAttribute("type")).toBe("button");
    expect(row.getAttribute("aria-haspopup")).toBe("dialog");
    // Still the ranking: place, name and total in the button's name.
    expect(row.getAttribute("aria-label")).toBe("Peringkat 1, OPUS, 40 poin. Lihat anggota");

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
      "Peringkat 1, HAIKU, 50 poin. Lihat anggota",
      "Peringkat 1, NEON, 50 poin. Lihat anggota",
      "Peringkat 3, OPUS, 30 poin. Lihat anggota",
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
      "Peringkat 1, HAIKU, 50 poin. Lihat anggota",
      "Peringkat 1, NEON, 50 poin. Lihat anggota",
      "Peringkat 3, OPUS, 30 poin. Lihat anggota",
      "Peringkat 4, CARBON, 10 poin. Lihat anggota",
      "Peringkat 5, ASTRA, 5 poin. Lihat anggota",
      "Peringkat 6, LUNA, 0 poin. Lihat anggota",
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
    expect(rowOf(/kelompokmu/).getAttribute("aria-label")).toBe("Peringkat 1, NEON, kelompokmu, 50 poin. Lihat anggota");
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
    expect(within(rapor()).queryByText("Penyesuaian")).toBeNull();
    rerender(<KlasemenScreen canPeek={false} revealed groups={adjusted} myGroupId="t1" />);
    expect(within(rapor()).getByText("Penyesuaian").nextElementSibling?.textContent).toBe("-20");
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
    expect(rows.map(row => row.getAttribute("aria-label"))).toEqual(six.map(group => `${group.name}, 0 poin. Lihat anggota`));
    expect(screen.queryByText(/Peringkat/)).toBeNull();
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
