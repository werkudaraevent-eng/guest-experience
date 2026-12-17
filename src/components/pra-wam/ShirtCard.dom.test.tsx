// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShirtCard } from "./BerandaCards";

afterEach(cleanup);

describe("ShirtCard", () => {
  it("asks for the size while none is chosen, and opens the page", () => {
    render(<ShirtCard size={null} href="/wam/ukuran-kaos" />);
    expect(screen.getByText("Perlu dipilih")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/wam/ukuran-kaos");
  });

  it("shows the chosen size and that it can be changed", () => {
    render(<ShirtCard size="L" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("Ukuran kaosmu L")).toBeTruthy();
    expect(screen.getByText("Ketuk untuk mengubahnya")).toBeTruthy();
    expect(screen.queryByText("Perlu dipilih")).toBeNull();
  });
});
