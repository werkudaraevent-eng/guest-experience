import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REQUEST_WINDOW_SECONDS, REQUESTS_PER_WINDOW } from "@/lib/main-wam/fotografer/limits";
import { RATE_LIMIT_MOST } from "./http";

/** Every route's limit fits consume_rate_limit (1 to 1000); a bigger one fails every request (Wishing Corner, 10 Dec 2026). */
const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : path.endsWith("route.ts") ? [path] : [];
});

describe("rate limits", () => {
  it("never ask the database for more than it takes", () => {
    const over = files("src/app").flatMap(file => [...readFileSync(file, "utf8").matchAll(/enforceRateLimit\([^;]*?,\s*(\d+)\)/g)]
      .filter(match => Number(match[1]) > RATE_LIMIT_MOST).map(match => `${file}: ${match[1]}`));
    expect(over).toEqual([]);
  });

  it("lets the photographers' network make 3,000 requests per 10 minutes, within what one window takes", () => {
    expect(REQUESTS_PER_WINDOW).toBeLessThanOrEqual(RATE_LIMIT_MOST);
    expect((REQUESTS_PER_WINDOW * 600) / REQUEST_WINDOW_SECONDS).toBe(3000);
  });
});
