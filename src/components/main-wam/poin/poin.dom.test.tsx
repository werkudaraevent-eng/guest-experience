import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/main-wam/i18n";
import { PointHistoryScreen } from "@/components/main-wam/peserta/saya/PointHistoryScreen";
import { SayaScreen } from "@/components/main-wam/peserta/saya/SayaScreen";
import { setActiveLang } from "@/lib/main-wam/i18n";
import { DEFAULT_POINT_RULES, type PointHistoryRow, type PointRules } from "@/lib/main-wam/poin";
import { mainWamScreen, showsBottomBar } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { KarbonPointHint, MomenPointHint } from "./PointHint";

/* Riwayat poin, its row in Saya and the one-line points notes on Momen and Jejak karbon (23 Des 2026). Fake names only. */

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
const RULES: PointRules = { ...DEFAULT_POINT_RULES };
const text = () => document.body.textContent ?? "";

describe("Riwayat poin", () => {
  it("shows the total, then every row with its icon, what it was, +N poin and the WIB time; the mission and the panitia keep their own words", () => {
    render(<PointHistoryScreen rows={ROWS} total={1295} migrated rules={RULES} />);
    const total = screen.getByRole("region", { name: "Total poinmu" });
    expect(total.textContent).toContain("1.295");
    expect(total.textContent).toContain("Poinmu juga dihitung untuk tim di Klasemen WAM.");
    const list = screen.getByLabelText("Riwayat poin", { selector: "div" });
    const rows = [...list.children].map(row => row.textContent);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatch(/Bonus rasa syukur.*Sel, 5 Jan · 15\.24.*\+35 poin/);
    expect(rows[1]).toMatch(/Posting Momen.*15\.22.*\+20 poin/);
    expect(rows[2]).toMatch(/Foto tim di taman kota.*\+1\.200 poin/);
    expect(rows[3]).toMatch(/Jejak karbon.*09\.05.*\+30 poin/);
    expect(rows[4]).toMatch(/Bantu registrasi.*\+10 poin/);
    expect(list.querySelectorAll("svg").length).toBeGreaterThanOrEqual(5);
    expect(screen.queryByText(/menunggu pembaruan sistem/)).toBeNull();
  });

  it("says how to earn points with the numbers Admin set (never typed in the screen)", () => {
    render(<PointHistoryScreen rows={[]} total={0} migrated rules={{ momenPoints: 25, momenCooldownMin: 90, gratitudeMin: 5, gratitudeMax: 40, karbonPoints: 15 }} />);
    const how = [...screen.getByLabelText("Cara dapat poin", { selector: "div" }).children].map(row => row.textContent);
    expect(how[0]).toMatch(/Posting Momen.*jeda 90 menit.*\+25 poin/);
    expect(how[1]).toMatch(/Status berisi rasa syukur.*\+5 sampai \+40/);
    expect(how[2]).toMatch(/Mengisi Jejak karbon.*Sekali, tidak harus lengkap.*\+15 poin/);
    expect(how[3]).toMatch(/Menyelesaikan misi/);
  });

  it("leaves out a way that earns nothing", () => {
    render(<PointHistoryScreen rows={[]} total={0} migrated rules={{ ...RULES, momenPoints: 0, gratitudeMax: 0, gratitudeMin: 0 }} />);
    const how = screen.getByLabelText("Cara dapat poin", { selector: "div" }).textContent;
    expect(how).not.toMatch(/Posting Momen|rasa syukur/);
    expect(how).toMatch(/Jejak karbon/);
  });

  it("empty: says where points come from; before the migration: a calm note", () => {
    const { unmount } = render(<PointHistoryScreen rows={[]} total={0} migrated rules={RULES} />);
    expect(screen.getByRole("heading", { name: "Belum ada poin" })).toBeTruthy();
    expect(text()).toContain("Poin muncul di sini setiap kamu posting Momen, menyelesaikan misi, atau mengisi Jejak karbon.");
    unmount();
    render(<PointHistoryScreen rows={[]} total={0} migrated={false} rules={RULES} />);
    expect(screen.getByRole("status").textContent).toContain("Riwayat poin menunggu pembaruan sistem.");
  });

  it("speaks English with the same numbers", () => {
    render(<LangProvider lang="en"><PointHistoryScreen rows={ROWS.slice(1, 2)} total={20} migrated rules={RULES} /></LangProvider>);
    expect(screen.getByRole("region", { name: "Your total points" })).toBeTruthy();
    expect(text()).toMatch(/Moment post.*\+20 points/);
  });

  it("is a detail screen under Saya: its title, back to Saya, no bottom bar", () => {
    const frame = mainWamScreen(mainWamPath.pointHistory);
    expect(frame).toMatchObject({ tab: "saya", level: "detail", title: "Riwayat poin", back: { title: "Saya" } });
    expect(showsBottomBar(frame)).toBe(false);
    expect(mainWamScreen(mainWamPath.pointHistory, "en")?.title).toBe("Points history");
  });

  it("Saya has a Riwayat poin row that opens it", () => {
    render(<SayaScreen name="Tika" fullName="Tika Contoh" line="Desainer - Kreatif" photo={null} room={null} points={340} />);
    expect(screen.getByRole("link", { name: "Riwayat poin" }).getAttribute("href")).toBe(mainWamPath.pointHistory);
    expect(screen.getByRole("link", { name: /Misi dan poin.*340 poin/ })).toBeTruthy();
  });
});

describe("the points notes", () => {
  const NOW = new Date("2027-01-05T09:40:00+07:00");

  it("Momen: +20 per post and the gratitude bonus, from the rules", () => {
    render(<MomenPointHint rules={RULES} nextAt={null} now={NOW} />);
    expect(text()).toBe("+20 poin tiap posting · bonus sampai +50 kalau statusmu berisi rasa syukur");
  });

  it("Momen during the pause: when the post's points come back (WIB), the bonus stays", () => {
    render(<MomenPointHint rules={RULES} nextAt="2027-01-05T03:30:00.000Z" now={NOW} />);
    expect(text()).toBe("Poin posting berikutnya mulai pukul 10.30 · bonus sampai +50 kalau statusmu berisi rasa syukur");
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
