import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AwardNightScreen, type AwardNightProps } from "./AwardNightScreen";
import { BerandaUndanganCard } from "./BerandaUndanganCard";

/*
 * Undangan Award Night (locked 23 Dec 2026): the envelope with the Werkudara seal, then the invitation with no
 * RSVP (everyone attends), the date, time and place, the dress code with its menu, the detail of the session,
 * and the invitation's number. Opening it tells the server once.
 */

// next/font only runs inside Next's compiler.
vi.mock("./font", () => ({ filmSerif: { variable: "film-serif" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026" }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

const props: AwardNightProps = {
  fullName: "Rani Pratiwi", day: "Kamis\n7 Jan", time: "18.00\nsampai 23.00", place: "Ballroom Hotel",
  dresscode: "", sessionHref: "/wam2026/agenda/s1", dresscodeHref: "/wam2026/dresscode#award", serial: "NO. 014 / 060", opened: false,
  dateLine: "Kamis, 7 Januari 2027, 18.00 WIB", tonight: true,
};

describe("Undangan Awarding Night", () => {
  it("shows the envelope first, addressed to the person, and opens it once with the seal or the button", () => {
    vi.useFakeTimers();
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    render(<AwardNightScreen {...props} />);
    expect(screen.getByText("Kepada Rani Pratiwi")).toBeTruthy();
    expect(screen.queryByText("Lihat detail acara")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Buka amplop undangan" }));
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ kind: "undangan" });
    act(() => { vi.advanceTimersByTime(4000); });
    expect(screen.queryByText("Kepada Rani Pratiwi")).toBeNull();
  });

  it("opened before: straight to the invitation, with no confirmation buttons", () => {
    render(<AwardNightScreen {...props} opened />);
    expect(screen.getByRole("heading", { name: "Undangan Awarding Night" })).toBeTruthy();
    expect(screen.getByText("Rani Pratiwi")).toBeTruthy();
    expect(screen.getByText("Ballroom Hotel")).toBeTruthy();
    expect(screen.getByText("Sampai jumpa malam ini.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat detail acara" }).getAttribute("href")).toBe("/wam2026/agenda/s1");
    expect(screen.getByRole("link", { name: /Lihat contoh gaya/ }).getAttribute("href")).toBe("/wam2026/dresscode#award");
    expect(screen.getByText("NO. 014 / 060")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hadir|menyesuaikan|kendala/i })).toBeNull();
  });

  it("Beranda's card leads to the invitation", () => {
    render(<BerandaUndanganCard href="/wam2026/award-night" />);
    expect(screen.getByRole("heading", { name: "Undangan Awarding Night" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka undangan" }).getAttribute("href")).toBe("/wam2026/award-night");
  });
});

/* The opening video (30 Dec 2026): started by the tap on the envelope, closed by the app's own lines. */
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
    fireEvent.click(screen.getByRole("button", { name: "Detail undangan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("link", { name: "Lihat detail acara" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Putar video undangan" }));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("Lewati and Escape lead to the invitation", () => {
    plays();
    render(<AwardNightScreen {...props} video={src} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    fireEvent.click(screen.getByRole("button", { name: "Lewati" }));
    expect(screen.getByRole("heading", { name: "Undangan Awarding Night" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Putar video undangan" }));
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
    vi.useFakeTimers();
    render(<AwardNightScreen {...props} video={src} />);
    fireEvent.error(film());
    fireEvent.click(screen.getByRole("button", { name: "Buka undangan" }));
    act(() => { vi.advanceTimersByTime(4000); });
    expect(screen.getByRole("heading", { name: "Undangan Awarding Night" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Putar video undangan" })).toBeNull();
  });

  it("on another day the wording does not say malam ini", () => {
    render(<AwardNightScreen {...props} opened tonight={false} />);
    expect(screen.queryByText(/malam ini/i)).toBeNull();
    expect(screen.getByText("Sampai jumpa di Awarding Night.")).toBeTruthy();
  });
});
