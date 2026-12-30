import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AwardNightScreen, type AwardNightProps } from "./AwardNightScreen";
import { BerandaUndanganCard } from "./BerandaUndanganCard";

/*
 * Undangan Awarding Night (30 Dec 2026, in place of the envelope and the KV card of 23 Dec): the person's name with
 * Buka undangan, then the invitation on the film's last picture, with no RSVP (everyone attends), the date, time and
 * place, the dress code with its menu, and the session's detail. Opening it tells the server once.
 */

// next/font only runs inside Next's compiler.
vi.mock("./font", () => ({ filmSerif: { variable: "film-serif" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026" }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

const props: AwardNightProps = {
  fullName: "Rani Pratiwi", place: "Ballroom Hotel", sessionHref: "/wam2026/agenda/s1", dresscodeHref: "/wam2026/dresscode#award", homeHref: "/wam2026",
  opened: false, dateLine: "Kamis, 7 Januari 2027, 18.00 WIB",
};

describe("Undangan Awarding Night", () => {
  it("greets the person by name first, and opens onto the invitation when there is no film", () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    render(<AwardNightScreen {...props} />);
    expect(screen.getByRole("heading", { name: "Rani Pratiwi" })).toBeTruthy();
    expect(screen.queryByText("Dengan hormat, kami mengundang")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ kind: "undangan" });
    expect(screen.getByText("Dengan hormat, kami mengundang")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Buka undangan" })).toBeNull();
  });

  it("opened before: straight to the invitation, with no confirmation buttons", () => {
    render(<AwardNightScreen {...props} opened />);
    expect(screen.getByRole("heading", { name: "Awarding Night" })).toBeTruthy();
    expect(screen.getByText("Rani Pratiwi")).toBeTruthy();
    expect(screen.getByText("Kamis, 7 Januari 2027, 18.00 WIB")).toBeTruthy();
    expect(screen.getByText("Ballroom Hotel, Batu")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Detail acara" }).getAttribute("href")).toBe("/wam2026/agenda/s1");
    expect(screen.getByRole("link", { name: "Lihat dress code" }).getAttribute("href")).toBe("/wam2026/dresscode#award");
    expect(screen.queryByRole("button", { name: /Hadir|menyesuaikan|kendala/i })).toBeNull();
  });

  it("fills the phone without the title bar, and still leads back", () => {
    const { container } = render(<AwardNightScreen {...props} />);
    expect(container.querySelector("[data-mw-hide-topbar]")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kembali" }).getAttribute("href")).toBe("/wam2026");
  });

  it("Beranda's card leads to the invitation", () => {
    render(<BerandaUndanganCard href="/wam2026/award-night" />);
    expect(screen.getByRole("heading", { name: "Undangan Awarding Night" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka undangan" }).getAttribute("href")).toBe("/wam2026/award-night");
  });
});

/* The opening video (30 Dec 2026): started by the tap on Buka undangan, closed by the app's own lines. */
describe("Video undangan", () => {
  const src = "/api/wam/acara/kiriman/video/video?slot=undangan&v=1";
  const film = () => document.querySelector("video") as HTMLVideoElement;
  const at = (seconds: number, duration = 25) => {
    Object.defineProperty(film(), "duration", { configurable: true, value: duration });
    Object.defineProperty(film(), "currentTime", { configurable: true, writable: true, value: seconds });
    fireEvent.timeUpdate(film());
  };
  const plays = (result: () => Promise<void> = () => Promise.resolve()) => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    return vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(result);
  };

  it("plays with sound from the tap, then writes the person's name, the time and the place in the last seconds", () => {
    const play = plays();
    render(<AwardNightScreen {...props} video={src} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(film().muted).toBe(false);
    at(10);
    expect(screen.queryByText("Dengan hormat, kami mengundang")).toBeNull();
    at(18.1);
    expect(screen.getByText("Rani Pratiwi")).toBeTruthy();
    expect(screen.getByText("Kamis, 7 Januari 2027, 18.00 WIB")).toBeTruthy();
    expect(screen.getByText("Ballroom Hotel, Batu")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat dress code" }).getAttribute("href")).toBe("/wam2026/dresscode#award");
    expect(screen.queryByRole("button", { name: "Lewati" })).toBeNull();
    fireEvent.ended(film());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Rani Pratiwi")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Putar lagi" }));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("Lewati and Escape lead to the invitation", () => {
    plays();
    render(<AwardNightScreen {...props} video={src} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    fireEvent.click(screen.getByRole("button", { name: "Lewati" }));
    expect(screen.getByRole("heading", { name: "Awarding Night" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Putar lagi" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("refused with sound it plays silent, and offers the sound", async () => {
    let calls = 0;
    const play = plays(() => (calls++ ? Promise.resolve() : Promise.reject(new DOMException("no", "NotAllowedError"))));
    render(<AwardNightScreen {...props} video={src} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    await act(async () => { await Promise.resolve(); });
    expect(play).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "Nyalakan suara" })).toBeTruthy();
  });

  it("a video that cannot be read never keeps anyone from the invitation", () => {
    plays();
    render(<AwardNightScreen {...props} video={src} />);
    fireEvent.error(film());
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    expect(screen.getByRole("heading", { name: "Awarding Night" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Putar lagi" })).toBeNull();
  });
});
