import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { PointHistoryScreen } from "@/components/main-wam/peserta/saya/PointHistoryScreen";
import { SayaScreen } from "@/components/main-wam/peserta/saya/SayaScreen";
import { setActiveLang } from "@/lib/main-wam/i18n";
import { DEFAULT_POINT_RULES, NO_POINT_PARTS, plainRules, type PointHistoryRow, type PointParts, type PointRules } from "@/lib/main-wam/poin";
import { mainWamScreen, showsBottomBar } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { KarbonPointHint, MomenPointHint } from "./PointHint";

/* Rincian poin and the one-line points notes on Momen and Jejak karbon (23 Des 2026). Fake names only. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/saya/poin" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

afterEach(() => { cleanup(); setActiveLang("id"); });

const ROWS: PointHistoryRow[] = [
  { id: "a", kind: "gratitude", points: 35, label: "Gratitude di status Momen", at: "2027-01-05T15:24:00+07:00" },
  { id: "b", kind: "momen", points: 20, label: "Posting Momen", at: "2027-01-05T15:22:00+07:00" },
  { id: "c", kind: "misi", points: 1200, label: "Foto tim di taman kota", at: "2027-01-05T13:10:00+07:00" },
  { id: "d", kind: "karbon", points: 30, label: "Mengisi Jejak karbon", at: "2027-01-05T09:05:00+07:00" },
  { id: "e", kind: "manual", points: 10, label: "Bantu registrasi", at: "2027-01-05T07:45:00+07:00" },
];
const RULES: PointRules = plainRules(DEFAULT_POINT_RULES);
const text = () => document.body.textContent ?? "";

const PARTS: PointParts = { mandiri: 1200, share: 18, momen: 55, karbon: 30, manual: 10 };
const TEAM = { name: "CARBON", kelompok: 180, mandiri: 1240 };
const pairs = (region: HTMLElement) => [...region.querySelectorAll("dt")].map(dt => `${dt.textContent} ${dt.nextElementSibling?.textContent}`);

describe("Rincian poin", () => {
  it("shows what my points are made of, adding up to the total, then the kelompok's points from Misi", () => {
    render(<PointHistoryScreen rows={ROWS} total={1313} parts={PARTS} team={TEAM} migrated />);
    const mine = screen.getByRole("region", { name: "Poinmu" });
    expect(mine.textContent).toContain("1.313");
    expect(pairs(mine)).toEqual(["Misi mandiri 1.200", "Bagian misi kelompok 18", "Aktivitas di Momen 55", "Jejak karbon 30", "Poin dari panitia 10"]);
    expect(Object.values(PARTS).reduce((sum, points) => sum + points, 0)).toBe(1313);
    const team = screen.getByRole("region", { name: "Poin tim CARBON dari Misi" });
    expect(team.textContent).toContain("1.420");
    expect(pairs(team)).toEqual(["Misi kelompok 180", "Rata-rata misi mandiri anggota 1.240"]);
    expect(text()).not.toContain("Contoh angka");
  });

  it("lists every row that earned points: what it was, the WIB time and +N; the mission and the panitia keep their own words", () => {
    render(<PointHistoryScreen rows={ROWS} total={1313} parts={PARTS} migrated />);
    const rows = [...screen.getByLabelText("Riwayat poinmu", { selector: "div" }).children].map(row => row.textContent);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatch(/Bonus rasa syukur.*Sel, 5 Jan · 15\.24.*\+35/);
    expect(rows[1]).toMatch(/Posting Momen.*15\.22.*\+20/);
    expect(rows[2]).toMatch(/Foto tim di taman kota.*\+1\.200/);
    expect(rows[3]).toMatch(/Jejak karbon.*09\.05.*\+30/);
    expect(rows[4]).toMatch(/Bantu registrasi.*\+10/);
    expect(screen.queryByText(/menunggu pembaruan sistem/)).toBeNull();
  });

  it("leaves out the team without a kelompok, the panitia's points when there are none, and marks Mode demo's figures", () => {
    const { rerender } = render(<PointHistoryScreen rows={ROWS} total={1303} parts={{ ...PARTS, manual: 0 }} migrated />);
    expect(screen.queryByRole("region", { name: /Poin tim/ })).toBeNull();
    expect(pairs(screen.getByRole("region", { name: "Poinmu" })).join()).not.toContain("panitia");
    rerender(<PointHistoryScreen rows={ROWS} total={1303} parts={PARTS} team={{ ...TEAM, sample: true }} migrated />);
    expect(screen.getByText("Contoh angka")).toBeTruthy();
  });

  it("explains nothing: how points count is in Panduan misi (25 Dec 2026)", () => {
    render(<PointHistoryScreen rows={ROWS} total={1313} parts={PARTS} team={TEAM} migrated />);
    expect(text()).not.toMatch(/Dibagi rata|Cara poin dihitung|Cara dapat poin/);
  });

  it("empty: says where points come from; only a share so far: no empty note; before the migration: a calm note", () => {
    const { rerender } = render(<PointHistoryScreen rows={[]} total={0} parts={NO_POINT_PARTS} migrated />);
    expect(screen.getByRole("heading", { name: "Belum ada poin" })).toBeTruthy();
    expect(text()).toContain("Poin muncul di sini setiap kamu posting Momen, menyelesaikan misi, atau mengisi Jejak karbon.");
    rerender(<PointHistoryScreen rows={[]} total={18} parts={{ ...NO_POINT_PARTS, share: 18 }} migrated />);
    expect(screen.queryByText("Belum ada poin")).toBeNull();
    rerender(<PointHistoryScreen rows={[]} total={0} parts={NO_POINT_PARTS} migrated={false} />);
    expect(screen.getByRole("status").textContent).toContain("Riwayat poin menunggu pembaruan sistem.");
  });

  it("says kindly why a post earned nothing, and whom to tell when that is wrong", () => {
    const rows = (["spam", "ai"] as const).map(withdrawn => ({ ...ROWS[1], id: withdrawn, kind: "momen" as const, points: -20, withdrawn }));
    const { unmount } = render(<PointHistoryScreen rows={rows} total={0} parts={NO_POINT_PARTS} migrated />);
    expect(text()).toMatch(/Poin ditahan, terbaca sebagai spam.*Keliru\? Kabari panitia.*-20/);
    expect(text()).toContain("Poin ditahan, terbaca sebagai buatan AI");
    unmount();
    render(<LangProvider lang="en"><PointHistoryScreen rows={rows} total={0} parts={NO_POINT_PARTS} migrated /></LangProvider>);
    expect(text()).toMatch(/Points held, read as spam.*Wrong\? Tell the committee/);
  });

  it("speaks English with the same numbers", () => {
    render(<LangProvider lang="en"><PointHistoryScreen rows={ROWS.slice(1, 2)} total={1313} parts={PARTS} team={TEAM} migrated /></LangProvider>);
    expect(screen.getByRole("region", { name: "Your points" }).textContent).toContain("1,313");
    expect(screen.getByRole("region", { name: "Team CARBON points from Missions" })).toBeTruthy();
    expect(text()).toMatch(/Moment post.*\+20/);
  });

  it("is a detail screen: its title, no bottom bar, and Saya as the way back when it was not opened from Misi", () => {
    const frame = mainWamScreen(mainWamPath.pointHistory);
    expect(frame).toMatchObject({ tab: "saya", level: "detail", title: "Rincian poin", back: { title: "Saya" } });
    expect(showsBottomBar(frame)).toBe(false);
    expect(mainWamScreen(mainWamPath.pointHistory, "en")?.title).toBe("Points details");
  });

  it("Saya has no row for it: the points on Misi open it (24 and 25 Dec 2026)", () => {
    render(<SayaScreen name="Tika" fullName="Tika Contoh" line="Desainer - Kreatif" photo={null} room={null} points={340} />);
    expect(screen.queryByRole("link", { name: /Riwayat poin|Rincian poin/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Misi dan poin.*340 poin/ })).toBeTruthy();
  });
});

describe("the points notes", () => {
  const NOW = new Date("2027-01-05T09:40:00+07:00");

  it("Momen: +20 per post and the gratitude bonus, from the rules", () => {
    render(<MomenPointHint rules={RULES} nextAt={null} now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting · bonus sampai +50 kalau statusmu berisi rasa syukur");
  });

  it("Momen: a face in the picture earns more, and the line says so before the photo is sent", () => {
    const { unmount } = render(<MomenPointHint rules={DEFAULT_POINT_RULES} nextAt={null} now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting, +30 kalau ada wajah orang · bonus sampai +50 kalau statusmu berisi rasa syukur");
    unmount();
    render(<MomenPointHint rules={{ ...DEFAULT_POINT_RULES, gratitudeMax: 0, gratitudeMin: 0 }} nextAt={null} now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting, +30 kalau ada wajah orang");
  });

  it("Momen during the pause: when the post's points come back (WIB), the bonus stays", () => {
    render(<MomenPointHint rules={RULES} nextAt="2027-01-05T03:30:00.000Z" now={NOW} />);
    expect(text()).toBe("Poin posting berikutnya mulai pukul 10.30 · bonus sampai +50 kalau statusmu berisi rasa syukur");
  });

  it("Momen while the gratitude bonus is paused: no bonus is promised, until it is back", () => {
    const { unmount } = render(<MomenPointHint rules={RULES} nextAt={null} bonusNextAt="2027-01-05T03:30:00.000Z" now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting");
    unmount();
    render(<MomenPointHint rules={RULES} nextAt={null} bonusNextAt="2027-01-05T02:30:00.000Z" now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting · bonus sampai +50 kalau statusmu berisi rasa syukur");
  });

  it("Momen: a pause that has passed counts as none; a part worth 0 is left out; nothing to earn: no line", () => {
    const { unmount } = render(<MomenPointHint rules={{ ...RULES, momenPoints: 15 }} nextAt="2027-01-05T02:00:00.000Z" now={NOW} />);
    expect(text()).toMatch(/^\+15 poin tiap posting/);
    unmount();
    const again = render(<MomenPointHint rules={{ ...RULES, gratitudeMax: 0, gratitudeMin: 0 }} nextAt={null} now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting");
    again.unmount();
    const bonus = render(<MomenPointHint rules={{ ...RULES, momenPoints: 0 }} nextAt={null} now={NOW} />);
    expect(text()).toBe("Bonus sampai +50 poin kalau statusmu berisi rasa syukur");
    bonus.unmount();
    render(<MomenPointHint rules={{ ...RULES, momenPoints: 0, gratitudeMax: 0, gratitudeMin: 0 }} nextAt={null} now={NOW} />);
    expect(document.querySelector("[data-point-hint]")).toBeNull();
  });

  it("Jejak karbon: +30 once, need not be complete; 0: no line", () => {
    const { unmount } = render(<KarbonPointHint points={30} />);
    expect(text()).toBe("+30 poin sekali saat kamu mengisi, tidak harus lengkap");
    unmount();
    render(<KarbonPointHint points={0} />);
    expect(document.querySelector("[data-point-hint]")).toBeNull();
  });

  it("never cuts the words (no ellipsis class or line clamp)", () => {
    render(<LangProvider lang="en"><MomenPointHint rules={RULES} nextAt={null} now={NOW} /></LangProvider>);
    const hint = document.querySelector("[data-point-hint]")!;
    expect(hint.textContent).toBe("+20 points per post · a bonus of up to +50 when your status shows gratitude");
    expect(hint.className).not.toMatch(/clamp|ellipsis|truncate/i);
  });
});
