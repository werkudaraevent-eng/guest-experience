// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { GtsPlayer, GtsPlayState } from "@/lib/main-wam/gts";
import { GtsPlayers } from "./GtsPlayers";

/* The small table on the panitia's phone: who has not played, is playing, and is done. Made-up names only. */

afterEach(cleanup);
const someone = (n: number, state: GtsPlayState, extra: Partial<GtsPlayer> = {}): GtsPlayer => ({ id: `p${n}`, name: `Peserta ${n}`, group: "NEBULA", seat: `EKS-4 · ${n}A`, state, done: 0, of: 5, ...extra });
const names = () => within(screen.getByRole("table")).getAllByRole("rowheader").map(cell => cell.firstChild?.textContent);

describe("GtsPlayers", () => {
  it("starts with who has not played, and each choice shows its count and its people", () => {
    render(<GtsPlayers open people={[someone(2, "belum"), someone(3, "main", { done: 2 }), someone(4, "selesai", { done: 5 }), someone(5, "belum")]} />);
    expect(screen.getAllByRole("radio").map(item => item.textContent)).toEqual(["Belum 2", "Lagi main 1", "Selesai 1"]);
    expect(names()).toEqual(["Peserta 2", "Peserta 5"]);
    fireEvent.click(screen.getByRole("radio", { name: "Lagi main 1" }));
    expect(names()).toEqual(["Peserta 3"]);
    expect(screen.getByRole("table").textContent).toContain("2 dari 5");
  });

  it("stays small until everyone is asked for", () => {
    render(<GtsPlayers open people={Array.from({ length: 12 }, (_, i) => someone(i + 2, "belum"))} />);
    expect(names()).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Lihat semua 12 orang" }));
    expect(names()).toHaveLength(12);
  });

  it("marks who has no seat, leaves the column out when seats are unknown, and says so when nobody is left", () => {
    const { rerender } = render(<GtsPlayers open people={[someone(2, "belum", { seat: "" })]} />);
    expect(screen.getByRole("table").textContent).toContain("Tidak ada");
    rerender(<GtsPlayers open people={[someone(2, "belum", { seat: null })]} />);
    expect(screen.queryByRole("columnheader", { name: "Kursi" })).toBeNull();
    rerender(<GtsPlayers open people={[someone(2, "selesai", { done: 5 })]} />);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("Semua peserta sudah mulai main.")).toBeTruthy();
  });

  it("does not say anyone is still playing once the game is closed", () => {
    render(<GtsPlayers open={false} people={[someone(3, "main", { done: 2 })]} />);
    expect(screen.getByRole("radio", { name: "Belum selesai 1" })).toBeTruthy();
  });
});
