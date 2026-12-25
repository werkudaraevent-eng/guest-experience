import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { EMPTY_SCORES, type GroupStanding } from "@/lib/main-wam/klasemen";
import { BerandaKlasemen } from "./BerandaKlasemen";

/* Beranda's Klasemen card (owner, 26 Dec 2026): a sentence and every kelompok as a column. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/wam2026" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
afterEach(cleanup);

const six = (points: number[]): GroupStanding[] => ["OPUS", "HAIKU", "CARBON", "NEON", "ASTRA", "LUNA"].map((name, index) => ({
  id: `t${index + 1}`, number: index + 1, name, members: [], scores: { ...EMPTY_SCORES, misi: points[index] },
}));
const lanes = () => within(screen.getByRole("list")).getAllByRole("listitem");

describe("kartu Klasemen di Beranda", () => {
  it("is nothing at all while the panitia keep the Klasemen closed, or before there are kelompok", () => {
    const { container, rerender } = render(<BerandaKlasemen open={false} groups={six([1, 2, 3, 4, 5, 6])} />);
    expect(container.innerHTML).toBe("");
    rerender(<BerandaKlasemen open groups={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("is one link with all six kelompok, highest first, each said with its place and points, and mine marked", async () => {
    render(<BerandaKlasemen open groups={six([1570, 1080, 1330, 910, 1190, 640])} myGroupId="t3" />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/wam2026/klasemen");
    expect(link.textContent).toContain("CARBON di peringkat 2");
    expect(link.textContent).toContain("Timmu perlu 240 poin untuk menyamai OPUS.");
    expect(lanes()).toHaveLength(6);
    expect(lanes()[0].textContent).toContain("Peringkat 1, OPUS, 1.570 poin.");
    expect(lanes()[5].textContent).toContain("Peringkat 6, LUNA, 640 poin.");
    expect(lanes().filter(lane => lane.textContent?.includes("Timmu"))).toEqual([lanes()[1]]);
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
  });

  it("gives no place and no trophy in a column before any point", () => {
    render(<BerandaKlasemen open groups={six([0, 0, 0, 0, 0, 0])} myGroupId="t3" />);
    expect(screen.getByRole("link").textContent).toContain("Belum ada poin");
    expect(screen.getByRole("link").textContent).not.toContain("Peringkat");
    expect(screen.getByRole("list").querySelector("svg")).toBeNull();
  });

  it("speaks English", () => {
    render(<LangProvider lang="en"><BerandaKlasemen open groups={six([1570, 1080, 1330, 910, 1190, 640])} myGroupId="t1" /></LangProvider>);
    expect(screen.getByRole("link").textContent).toContain("OPUS is in the lead");
    expect(screen.getByRole("link").textContent).toContain("Your team is 240 points ahead of CARBON.");
  });
});
