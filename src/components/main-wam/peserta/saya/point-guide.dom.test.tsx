import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { DEFAULT_POINT_RULES, plainRules } from "@/lib/main-wam/poin";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { PointGuideScreen } from "./PointGuideScreen";

/* Panduan misi (25 Des 2026): the one page that explains the missions and the points. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/saya/bantuan/poin" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(cleanup);

const row = (name: string) => [...screen.getByRole("rowheader", { name: new RegExp(`^${name}`) }).closest("tr")!.children].map(cell => cell.textContent);

describe("Panduan misi", () => {
  it("is one guide: the steps of a mission, then how points count, with the numbers Admin set", async () => {
    render(<PointGuideScreen rules={{ ...plainRules(DEFAULT_POINT_RULES), momenPeoplePoints: 0, momenPoints: 25, momenCooldownMin: 45, karbonPoints: 30 }} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent)).toEqual(["Cara mengerjakan", "Cara poin dihitung"]);
    expect(screen.getAllByRole("listitem").map(item => item.querySelector("b")?.textContent)).toEqual(["Pilih misi", "Ambil foto dari aplikasi", "Tandai teman, lalu kirim", "Tunggu diperiksa"]);
    expect(row("Misi kelompok")).toEqual(["Misi kelompok", "Dibagi rata", "Utuh"]);
    expect(row("Misi mandiri")).toEqual(["Misi mandiri", "Utuh", "Rata-rata anggota"]);
    expect(row("Posting Momen")).toEqual(["Posting MomenJeda 45 menit", "+25", "Rata-rata anggota"]);
    expect(row("Posting Instan")).toEqual(["Posting InstanPaling banyak 30 sehari", "+5", "Rata-rata anggota"]);
    expect(row("Status rasa syukur")).toEqual(["Status rasa syukurJeda 45 menit", "+10 sampai +50", "Rata-rata anggota"]);
    expect(row("Reaksi di Momen")).toEqual(["Reaksi di MomenPaling banyak 30 sehari, digabung dengan komentar", "+2", "Rata-rata anggota"]);
    expect(row("Komentar di Momen")).toEqual(["Komentar di MomenSekali tiap foto rekan", "+5", "Rata-rata anggota"]);
    expect(row("Jejak karbon")).toEqual(["Jejak karbonSekali", "+30", "Rata-rata anggota"]);
    // Played alone on the train: the team gets the average (klasemen.ts); the other games count in full.
    expect(row("Games on Board")).toEqual(["Games on Board", "Tidak ada", "Rata-rata anggota"]);
    expect(row("Game lain")).toEqual(["Game lain", "Tidak ada", "Utuh"]);
    expect(screen.getByRole("link", { name: "Cara poin tim dihitung" }).getAttribute("href")).toBe(mainWamPath.teamPoints);
    expect(document.body.textContent).toContain("Tim dapat 100, kamu dapat 10.");
    expect(document.body.textContent).not.toMatch(/—|!/);
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
  });

  it("says what makes the points fair: a face earns more, a doubt little, and a day's reactions shrink", async () => {
    render(<PointGuideScreen rules={DEFAULT_POINT_RULES} fair />);
    expect(row("Posting Momen")).toEqual(["Posting MomenJeda 60 menit", "+20", "Rata-rata anggota"]);
    expect(row("Posting dengan wajah orang")).toEqual(["Posting dengan wajah orangPengganti poin posting, bukan tambahan", "+30", "Rata-rata anggota"]);
    expect(row("Reaksi di Momen")[0]).toBe("Reaksi di MomenUtuh sampai 30 sehari, digabung dengan komentar");
    const part = screen.getByRole("region", { name: "Supaya adil" }).textContent;
    expect(part).toContain("Yang masih diragukan dapat +5");
    expect(part).toContain("di atas 30 sehari dihitung setengah, dan di atas 90 sepersepuluh");
    expect(part).toContain("lebih dari 10 reaksi dalam satu menit");
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map(violation => violation.id)).toEqual([]);
    cleanup();
    render(<PointGuideScreen rules={{ ...DEFAULT_POINT_RULES, momenDoubtPoints: 0, interactionHalfUntil: 0 }} fair />);
    expect(screen.getByRole("region", { name: "Supaya adil" }).textContent).toMatch(/Yang masih diragukan, spam, dan gambar buatan AI tidak dapat poin/);
    expect(document.body.textContent).not.toContain("sepersepuluh");
    expect(row("Reaksi di Momen")[0]).toBe("Reaksi di MomenPaling banyak 30 sehari, digabung dengan komentar");
  });

  it("hides a rule Admin set to 0", () => {
    render(<PointGuideScreen rules={{ ...DEFAULT_POINT_RULES, karbonPoints: 0, momenPoints: 0, gratitudeMin: 0, gratitudeMax: 0, interactionDailyMax: 0, instanDailyMax: 0 }} />);
    expect(screen.getAllByRole("rowheader").map(cell => cell.textContent)).toEqual(["Misi kelompok", "Misi mandiri", "Games on Board", "Game lain"]);
  });

  it("keeps the daily cap in view when only comments earn", () => {
    render(<PointGuideScreen rules={{ ...plainRules(DEFAULT_POINT_RULES), reactionPoints: 0 }} />);
    expect(screen.queryByRole("rowheader", { name: /^Reaksi/ })).toBeNull();
    expect(row("Komentar di Momen")[0]).toBe("Komentar di MomenSekali tiap foto rekan. Paling banyak 30 sehari");
  });

  it("is a detail screen under Misi, in both languages", () => {
    expect(mainWamPath.pointGuide).toMatch(/\/misi\/poin$/);
    expect(mainWamScreen(mainWamPath.pointGuide)).toMatchObject({ level: "detail", title: "Panduan misi", back: { title: "Misi" } });
    render(<LangProvider lang="en"><PointGuideScreen rules={DEFAULT_POINT_RULES} /></LangProvider>);
    expect(row("Team mission")).toEqual(["Team mission", "Split evenly", "In full"]);
  });
});
