import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { sampleAwardLayar } from "@/lib/main-wam/award-night-sample";
import { LayarTv } from "./LayarTv";

/* Award Night on the TV: nothing about a ranking that is not revealed, not even that it is coming. */

afterEach(cleanup);
const tv = (scene: string) => render(<LayarTv initial={sampleAwardLayar(scene, new Date("2027-01-07T13:00:00Z"))} feedUrl={null} />).container.textContent ?? "";

describe("Awarding Night TV", () => {
  it("between scenes only names the evening", () => {
    expect(tv("kosong")).not.toMatch(/klasemen|peringkat|juara|poin|segera|nanti/i);
    expect(screen.getByRole("heading", { name: "Wastra Couture Awarding Night" })).toBeTruthy();
  });
  it("brings the three back without rank or points", () => {
    const text = tv("karaoke");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(text).not.toMatch(/juara|poin|\d{3}/i);
    cleanup();
    expect(tv("tampil")).toMatch(/Di panggung/);
  });
  it("reveals a place, keeps the ones above it empty, and ends with the whole table", () => {
    tv("peringkat:5");
    const places = screen.getAllByRole("listitem").map(item => item.textContent);
    expect(places.slice(0, 4)).toEqual(["1", "2", "3", "4"]);
    expect(screen.getByText("Peringkat 5")).toBeTruthy();
    cleanup();
    tv("peringkat:1");
    expect(screen.getByText("Juara 1")).toBeTruthy();
    cleanup();
    tv("final");
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
  });
});
