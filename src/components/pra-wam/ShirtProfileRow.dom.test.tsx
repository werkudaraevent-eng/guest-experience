// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShirtProfileRow } from "./ShirtProfileRow";

afterEach(cleanup);
const inList = (node: React.ReactElement) => render(<dl>{node}</dl>);

describe("ShirtProfileRow", () => {
  it("shows the size with a way to change it while open", () => {
    inList(<ShirtProfileRow size="L" state="buka" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("L", { exact: false }).textContent).toContain("L");
    expect(screen.getByRole("link", { name: "Ubah" }).getAttribute("href")).toBe("/wam/ukuran-kaos");
  });

  it("asks to choose while open and nothing is chosen", () => {
    inList(<ShirtProfileRow size={null} state="buka" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("Belum dipilih")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pilih" })).toBeTruthy();
  });

  it("shows the size without a link once closed", () => {
    inList(<ShirtProfileRow size="M" state="tutup" href="/wam/ukuran-kaos" />);
    expect(screen.getByText("M")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("leaves the line out when nothing was chosen and it is not open", () => {
    const { container } = inList(<ShirtProfileRow size={null} state="tutup" href="/x" />);
    expect(container.textContent).toBe("");
  });
});
