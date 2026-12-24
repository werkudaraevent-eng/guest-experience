import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { defaultSettings } from "@/lib/main-wam/settings";
import { WamAcaraHome } from "./WamAcaraHome";

/* Ringkasan (24 Des 2026): "Yang belum beres" replaces "Semua bagian", open items first. */

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(cleanup);

describe("Ringkasan", () => {
  it("lists what is still missing, open items before done ones, and no longer repeats the side menu", () => {
    render(<WamAcaraHome settings={defaultSettings()} testers={2} staff={{ count: 1, migrated: true }} shown todo={[
      { key: "kamar", title: "Pembagian kamar", note: "Sudah terbit untuk peserta.", href: "/admin/wam2026/kamar", done: true },
      { key: "pic", title: "PIC tiap sesi", note: "3 dari 5 sesi belum punya PIC.", href: "/admin/wam2026/rundown", done: false },
    ]} />);
    expect(screen.getByRole("heading", { name: "Yang belum beres" })).toBeTruthy();
    expect(screen.queryByText("Semua bagian")).toBeNull();
    const titles = screen.getAllByRole("link").map(link => link.textContent ?? "").filter(text => /PIC tiap sesi|Pembagian kamar/.test(text));
    expect(titles[0]).toContain("PIC tiap sesi");
    expect(titles[1]).toContain("Pembagian kamar");
  });

  it("shows no card when nothing could be counted", () => {
    render(<WamAcaraHome settings={defaultSettings()} testers={0} staff={{ count: 0, migrated: true }} shown />);
    expect(screen.queryByRole("heading", { name: "Yang belum beres" })).toBeNull();
  });
});
