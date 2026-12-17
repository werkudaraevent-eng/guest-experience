// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShirtCard } from "./BerandaCards";

afterEach(cleanup);

describe("ShirtCard", () => {
  it("asks for the size while open and none is chosen, and opens the page", () => {
    render(<ShirtCard size={null} state="buka" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("Perlu dipilih")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/wam/ukuran-kaos");
  });

  it("shows the chosen size and that it can be changed while open", () => {
    render(<ShirtCard size="L" state="buka" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("Ukuran kaosmu L")).toBeTruthy();
    expect(screen.getByText("Ketuk untuk mengubahnya")).toBeTruthy();
    expect(screen.queryByText("Perlu dipilih")).toBeNull();
  });

  it("keeps the chosen size once closed, saying it can no longer change", () => {
    render(<ShirtCard size="M" state="tutup" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("Ukuran kaosmu M")).toBeTruthy();
    expect(screen.getByText("Pemilihan sudah ditutup")).toBeTruthy();
    expect(screen.queryByText("Ketuk untuk mengubahnya")).toBeNull();
  });

  it("tells the person who never chose that it closed, with nothing to press", () => {
    render(<ShirtCard size={null} state="tutup" href="/wam/ukuran-kaos" />);
    expect(screen.getByText(/Pemilihan sudah ditutup/)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("leaves no card before it opens or while it is switched off, unless a size is already chosen", () => {
    const { container, rerender } = render(<ShirtCard size={null} state="belum" href="/x" />);
    expect(container.textContent).toBe("");
    rerender(<ShirtCard size={null} state="mati" href="/x" />);
    expect(container.textContent).toBe("");
    rerender(<ShirtCard size="S" state="mati" href="/x" />);
    expect(screen.getByText("Pemilihan sedang tidak dibuka")).toBeTruthy();
  });
});
