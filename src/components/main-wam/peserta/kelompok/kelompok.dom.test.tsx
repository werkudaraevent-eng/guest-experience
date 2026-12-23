import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { KelompokScreen, type KelompokView } from "./KelompokScreen";

/* Kelompokku (prototipe layar C dan D): the team card, my role, the people with their role, and the sheet of roles. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/saya/kelompok" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(cleanup);

const team: KelompokView = {
  number: 3, name: "CARBON", tagline: "Tim Penjelajah", specialization: "Kerja cepat", motto: "\"Jalan bareng.\"", meId: "b",
  members: [
    { id: "a", name: "Ana Contoh", department: "Keuangan", role: "Eksekutor" },
    { id: "b", name: "Bima Contoh", department: "Pemasaran", role: "Pencetus ide" },
    { id: "c", name: "Cika Contoh", department: "Keuangan", role: "eksekutor" },
  ],
};

describe("Kelompokku", () => {
  it("shows the team card with tagline, spesialisasi, motto in quotes once, and people and departments counted", () => {
    render(<KelompokScreen group={team} />);
    const card = screen.getByRole("region", { name: "CARBON" });
    expect(card.textContent).toContain("Kelompok 3");
    expect(card.textContent).toContain("Tim Penjelajah");
    expect(card.textContent).toContain("Spesialisasi: Kerja cepat");
    expect(card.textContent).toContain("“Jalan bareng.”");
    expect(card.textContent).toContain("3 orang · 2 departemen");
    expect(card.textContent).not.toMatch(/\b(MBTI|SJ|NF|SP|NT)\b/);
  });

  it("shows my role with its line, the people with their role chips, and marks me", () => {
    render(<KelompokScreen group={team} />);
    const mine = screen.getByRole("button", { name: "Peranmu di tim: Pencetus ide. Lihat penjelasan peran" });
    expect(mine.textContent).toContain("Memunculkan ide pertama saat tim mulai mencari cara.");
    const people = screen.getByRole("region", { name: "Anggota tim" });
    expect(within(people).getAllByRole("listitem")).toHaveLength(3);
    expect(within(people).getByText("(kamu)").closest("li")!.textContent).toContain("Bima Contoh");
    expect(within(people).getByRole("button", { name: "Ana Contoh: Eksekutor. Lihat penjelasan peran" })).toBeTruthy();
    expect(within(people).getByRole("button", { name: "Cika Contoh: Eksekutor. Lihat penjelasan peran" })).toBeTruthy();
  });

  it("opens the sheet from a role: the four rumpun explained and only this team's roles, mine marked", () => {
    render(<KelompokScreen group={team} />);
    fireEvent.click(screen.getByRole("button", { name: "Ana Contoh: Eksekutor. Lihat penjelasan peran" }));
    const sheet = screen.getByRole("dialog", { name: "Peran di tim" });
    expect(sheet.textContent).toContain("Peran bukan label.");
    expect(within(sheet).getAllByRole("listitem").map(item => item.querySelector("b")?.textContent)).toEqual(["SJ", "NF", "SP", "NT"]);
    expect(sheet.textContent).toContain("Perekat tim");
    expect([...sheet.querySelectorAll("dt")].map(dt => dt.textContent)).toEqual(["Pencetus ide (peranmu)", "Eksekutor"]);
    expect(sheet.textContent).not.toContain("Penengah");
  });

  it("hides every new piece cleanly before the migration (no identity, no roles)", () => {
    render(<KelompokScreen group={{ number: 3, name: "CARBON", meId: "b", members: team.members.map(member => ({ id: member.id, name: member.name, department: member.department })) }} />);
    const card = screen.getByRole("region", { name: "CARBON" });
    expect(card.textContent).not.toContain("Spesialisasi");
    expect(card.textContent).not.toContain("“");
    expect(screen.queryByRole("button", { name: /Peranmu di tim/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Lihat penjelasan peran/ })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("region", { name: "Anggota tim" }).textContent).toContain("Ana Contoh");
  });
});
