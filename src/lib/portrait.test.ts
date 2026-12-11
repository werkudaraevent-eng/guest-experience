import { describe, expect, it } from "vitest";
import { portraitPath, portraitSource, portraitTurn } from "./portrait";

describe("/portrait (11 Dec 2026)", () => {
  it("shows only our own screens", () => {
    expect(portraitSource("/up/ctl/wall")).toBe("/up/ctl/wall");
    expect(portraitSource("/tv/kantor")).toBe("/tv/kantor");
    expect(portraitSource("https://example.com/up/x")).toBeNull();
    expect(portraitSource("//example.com/up/x")).toBeNull();
    expect(portraitSource("/admin")).toBeNull();
    expect(portraitSource("/up/../admin")).toBeNull();
    expect(portraitSource(undefined)).toBeNull();
  });
  it("turns clockwise unless told 270", () => {
    expect(portraitTurn(null)).toBe(90);
    expect(portraitTurn("270")).toBe(270);
    expect(portraitPath("/up/ctl/wall")).toBe("/portrait?src=%2Fup%2Fctl%2Fwall");
  });
});
