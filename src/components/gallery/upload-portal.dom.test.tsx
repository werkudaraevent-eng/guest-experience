import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { UploadPortal } from "./UploadPortal";

afterEach(cleanup);

it("says why a link cannot be used and offers no picker", () => {
  render(<UploadPortal token={"a".repeat(43)} eventTitle="Kunjungan A" label="Budi" problem="Tautan ini sudah berakhir." remaining={null} waits />);
  expect(screen.getByRole("alert").textContent).toContain("sudah berakhir");
  expect(screen.queryByText("Pilih foto")).toBeNull();
});

it("shows the picker, what is left and whether photos wait for review", () => {
  render(<UploadPortal token={"a".repeat(43)} eventTitle="Kunjungan A" label="Fotografer Budi" problem={null} remaining={300} waits />);
  expect(screen.getByText("Pilih foto")).toBeTruthy();
  expect(screen.getByText(/Sisa jatah tautan ini: 300 foto/)).toBeTruthy();
  expect(screen.getByText(/menunggu persetujuan panitia/)).toBeTruthy();
  vi.restoreAllMocks();
});
