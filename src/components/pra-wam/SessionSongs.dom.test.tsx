import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SessionSongs } from "./SessionSongs";

afterEach(cleanup);

describe("Lirik lagu on Detail sesi", () => {
  it("shows nothing without songs", () => {
    const { container } = render(<SessionSongs songs={[]} />);
    expect(container.innerHTML).toBe("");
  });
  it("lists the songs in order, each opening to its stanzas; a single song is open at once", () => {
    const { container, rerender } = render(<SessionSongs songs={[
      { id: "lagu-1", title: "Lagu Satu", by: "Paduan suara", lyrics: "Baris satu\nBaris dua\n\nBait dua" },
      { id: "lagu-2", title: "Lagu Dua", by: "", lyrics: "Baris" },
    ]} />);
    expect(screen.getByRole("heading", { name: "Lirik lagu" })).toBeTruthy();
    const songs = container.querySelectorAll("details");
    expect(songs).toHaveLength(2);
    expect(songs[0].open).toBe(false);
    expect(songs[0].querySelectorAll("p")).toHaveLength(2);
    expect(songs[0].textContent).toContain("Paduan suara");
    rerender(<SessionSongs songs={[{ id: "lagu-1", title: "Lagu Satu", by: "", lyrics: "Baris" }]} />);
    expect(container.querySelector("details")?.open).toBe(true);
  });
});
