// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyMainWamMotion } from "@/components/main-wam/theme";
import { Snowfall } from "./Snowfall";
import css from "./season.module.css";

/** The real stylesheet, with the class names this run gives the module. */
const sheet = readFileSync("src/components/pra-wam/season/season.module.css", "utf8")
  .replace(/:global\(([^()]*)\)/g, "$1")
  .replace(/\.snow(?![\w-])/g, `.${css.snow}`);

/** As in production: the snow is drawn by the /wam layout, beside the app and not inside its theme root. */
const page = (app: "wam2026" | "prawam") => {
  const { container } = render(<div>
    <style>{sheet}</style>
    {app === "wam2026" ? <div data-main-wam="">Beranda</div> : <div>Pra WAM</div>}
    <Snowfall />
  </div>);
  act(() => { vi.advanceTimersByTime(1); });
  return () => getComputedStyle(container.querySelector("[aria-hidden]")!).display;
};

describe("Salju dan Kurangi gerak", () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("berhenti saat Kurangi gerak dinyalakan di WAM 2026, dan turun lagi saat dimatikan", () => {
    const display = page("wam2026");
    expect(display()).not.toBe("none");
    applyMainWamMotion(true);
    expect(display()).toBe("none");
    applyMainWamMotion(false);
    expect(display()).not.toBe("none");
  });

  it("tidak mengubah Pra WAM, yang punya sakelar Salju turun sendiri", () => {
    const display = page("prawam");
    applyMainWamMotion(true);
    expect(display()).not.toBe("none");
  });
});
