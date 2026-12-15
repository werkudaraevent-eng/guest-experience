import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { sampleTvFeed } from "@/app/dev-preview/tv/sample";
import { TvBoard } from "./TvBoard";
import { SlideAudio } from "./TvAudio";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** What the player's play() does: starts, or is refused the way a browser refuses sound nobody asked for by hand. */
function player(answer: "plays" | "refused") {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => answer === "plays" ? Promise.resolve() : Promise.reject(new DOMException("blocked", "NotAllowedError")));
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  return { play, pause };
}
const audio = (container: HTMLElement) => container.querySelector("audio") as HTMLAudioElement;

describe("the sound of a picture", () => {
  beforeEach(() => { player("plays"); });

  it("plays by itself, with nothing drawn, and says nothing while it plays", async () => {
    const { play } = player("plays");
    const { container } = render(<SlideAudio src="/api/tv/audio/r1" loop={false} />);
    expect(audio(container).getAttribute("src")).toBe("/api/tv/audio/r1");
    expect(audio(container).hasAttribute("controls")).toBe(false);
    expect(play).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("starts over at its end only when its picture is alone in the playlist", () => {
    const { container, rerender } = render(<SlideAudio src="/api/tv/audio/r1" loop={false} />);
    expect(audio(container).loop).toBe(false);
    rerender(<SlideAudio src="/api/tv/audio/r1" loop />);
    expect(audio(container).loop).toBe(true);
  });

  it("stops when its picture goes", () => {
    const { pause } = player("plays");
    const { unmount } = render(<SlideAudio src="/api/tv/audio/r1" loop={false} />);
    unmount();
    expect(pause).toHaveBeenCalled();
  });

  it("is not played again when the board redraws the same picture", () => {
    const { play } = player("plays");
    const { rerender } = render(<SlideAudio src="/api/tv/audio/r1" loop={false} />);
    rerender(<SlideAudio src="/api/tv/audio/r1" loop={false} />);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("says how to turn the sound on when the browser refuses it, and plays after one press", async () => {
    const { play } = player("refused");
    render(<SlideAudio src="/api/tv/audio/r1" loop={false} />);
    expect((await screen.findByRole("note")).textContent).toBe("Suara belum menyala. Tekan OK di remote atau klik layar sekali.");
    play.mockImplementation(() => Promise.resolve());
    fireEvent.pointerDown(window);
    await vi.waitFor(() => expect(screen.queryByRole("note")).toBeNull());
    expect(play).toHaveBeenCalledTimes(2);
  });
});

describe("the board with a picture that has sound", () => {
  const feed = (audio?: string) => ({
    ...sampleTvFeed({}),
    playlist: [{ id: "s1", kind: "gambar" as const, title: "Poster mendatar", body: "", seconds: 10, src: "/api/tv/image/s1", ...(audio ? { audio } : {}) }],
  });

  it("plays the sound while that picture shows", () => {
    const { play } = player("plays");
    const { container } = render(<TvBoard initial={feed("/api/tv/audio/r1")} />);
    expect(audio(container).getAttribute("src")).toBe("/api/tv/audio/r1");
    expect(play).toHaveBeenCalled();
  });

  it("has no player for a picture without sound", () => {
    const { container } = render(<TvBoard initial={feed()} />);
    expect(container.querySelector("audio")).toBeNull();
  });
});
