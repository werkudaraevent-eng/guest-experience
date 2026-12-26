import { expect, it } from "vitest";
import { faceCrop } from "./square-photo";

it("cuts a portrait near its top and a landscape in its middle", () => {
  expect(faceCrop(3000, 4000)).toEqual({ sx: 0, sy: 200, side: 3000 });
  expect(faceCrop(4000, 3000)).toEqual({ sx: 500, sy: 0, side: 3000 });
});
