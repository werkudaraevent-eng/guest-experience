import { expect, it } from "vitest";
import { seasonGreeting } from "./season";

it("follows the date: December, Christmas, the last days of the year, then the new year", () => {
  expect(seasonGreeting("2026-12-03").title).toBe("Desember sudah tiba");
  expect(seasonGreeting("2026-12-23").title).toBe("Desember sudah tiba");
  expect(seasonGreeting("2026-12-24").title).toBe("Selamat Natal");
  expect(seasonGreeting("2026-12-26").title).toBe("Selamat Natal");
  expect(seasonGreeting("2026-12-27").title).toBe("Sebentar lagi tahun baru");
  expect(seasonGreeting("2026-12-31").title).toBe("Sebentar lagi tahun baru");
  expect(seasonGreeting("2027-01-01").title).toBe("Selamat Tahun Baru 2027");
  expect(seasonGreeting("2027-01-04").title).toBe("Selamat Tahun Baru 2027");
  expect(seasonGreeting("2026-11-30").title).toBe("Desember sudah tiba");
});
