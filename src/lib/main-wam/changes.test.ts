import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BACK_REFRESH_AFTER_MS } from "@/components/main-wam/shell/KeptScreens";

const files = (pattern: string, ...where: string[]) => execFileSync("grep", ["-rlE", pattern, ...where, "--include=*.ts", "--include=*.tsx"], { encoding: "utf8" }).trim().split("\n").filter(file => !file.includes(".test."));

describe("a kept screen never hides what the person just did", () => {
  it("every file of the app that sends something itself says so (noteChange)", () => {
    // Read only, or not a participant's save: the map file, downloads, the TV and live links, the locks of the games, Tanya AI's question, the photographers' own page (no sign-in), the phone's position for Titik kumpul (no screen shows it).
    const quiet = ["peta/useBase.ts", "unduh/browser.ts", "layar/LiveLink.tsx", "layar/useLayar.ts", "game/kunci/LockWatch.tsx", "momen/Mosaic.tsx", "tanya/TanyaAi.tsx", "fotografer/upload/api.ts", "titik/GatherWatch.tsx"];
    const silent = files("\\bfetch\\(", "src/components/main-wam", "src/components/pra-wam/api.ts").filter(file => !quiet.some(name => file.endsWith(name)) && !readFileSync(file, "utf8").includes("noteChange("));
    expect(silent).toEqual([]);
  });

  it("a page's time without asking is the same for a tap (unstable_dynamicStaleTime) and for Back (freshFor)", () => {
    const pages = files("unstable_dynamicStaleTime = ", "src/app/wam/acara");
    expect(pages).toHaveLength(10);
    for (const page of pages) {
      const text = readFileSync(page, "utf8");
      const seconds = Number(/unstable_dynamicStaleTime = (\d+);/.exec(text)?.[1]);
      const opened = text.match(/<KeepScreen[ >]/g)?.length ?? 0;
      expect(opened, page).toBeGreaterThan(0);
      if (seconds * 1000 !== BACK_REFRESH_AFTER_MS) expect(text.split("<KeepScreen freshFor={unstable_dynamicStaleTime * 1000}>").length - 1, page).toBe(opened);
    }
  });
});
