import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AwardNightScreen, type AwardNightProps } from "./AwardNightScreen";
import { BerandaUndanganCard } from "./BerandaUndanganCard";

/*
 * Undangan Award Night (locked 23 Dec 2026): the envelope with the Werkudara seal, then the invitation with no
 * RSVP (everyone attends), the date, time and place, the dress code with its menu, the detail of the session,
 * and the invitation's number. Opening it tells the server once.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026" }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

const props: AwardNightProps = {
  fullName: "Rani Pratiwi", day: "Kamis\n7 Jan", time: "18.00\nsampai 23.00", place: "Ballroom Hotel",
  dresscode: "", sessionHref: "/wam2026/agenda/s1", dresscodeHref: "/wam2026/dresscode#award", serial: "NO. 014 / 060", opened: false,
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
