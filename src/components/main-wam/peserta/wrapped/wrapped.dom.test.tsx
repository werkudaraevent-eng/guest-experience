import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SAMPLE_WRAPPED, SAMPLE_WRAPPED_EMPTY } from "@/lib/main-wam/wrapped-sample";
import { BerandaWrappedCard } from "./BerandaWrappedCard";
import { WrappedScreen } from "./WrappedScreen";

/* Wrapped v2: the story moves with the buttons, the arrow keys and a tap; parts without data say so; the video is honest. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/wrapped" }));

afterEach(() => { cleanup(); });

const next = () => fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
const prev = () => fireEvent.click(screen.getByRole("button", { name: "Sebelumnya" }));
const step = () => screen.getByRole("progressbar").getAttribute("aria-valuenow");

describe("Wrapped: cerita", () => {
  it("goes through the six parts and back", () => {
    render(<WrappedScreen data={SAMPLE_WRAPPED} closeHref="/wam2026" />);
    expect(screen.getByRole("heading", { name: "Halo, Rani" })).toBeTruthy();
    expect(step()).toBe("1");
    expect((screen.getByRole("button", { name: "Sebelumnya" }) as HTMLButtonElement).disabled).toBe(true);

    next();
    expect(screen.getByText("14")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "dari 16 sesi kamu hadiri" })).toBeTruthy();
    expect(screen.getByText("Karaoke Battle")).toBeTruthy();

    next();
    expect(screen.getByText("Reaksi terbanyak · Karaoke Battle · 25 reaksi")).toBeTruthy();
    expect(screen.getByText("foto kamu unggah, dan kamu ditandai di 12 foto teman.")).toBeTruthy();

    prev();
    expect(step()).toBe("2");
    next(); next();
    expect(screen.getByLabelText("Peringkat 3")).toBeTruthy();
    expect(screen.getByText("Bersama 9 rekan setim, kamu menutup WAM di peringkat 3 Klasemen.")).toBeTruthy();
    expect(screen.getByText("3.400")).toBeTruthy();
    expect(screen.getByText("12,4 kg")).toBeTruthy();

    next();
    expect(screen.getByRole("heading", { name: "Someone wants to say hi" })).toBeTruthy();
    expect(screen.getByText("Video segera hadir")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /putar/i })).toBeNull();

    next();
    expect(step()).toBe("6");
    expect(screen.getByRole("button", { name: "Simpan gambar" })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Rani · OPUS, Sesi hadir 14\/16, Foto 38, Poin 3\.400, Tim #3 OPUS/ })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Berikutnya" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Tutup Wrapped" }).getAttribute("href")).toBe("/wam2026");
  });

  it("moves with the arrow keys and a tap (left third back, elsewhere forward)", () => {
    render(<WrappedScreen data={SAMPLE_WRAPPED} />);
    const region = screen.getByRole("region", { name: "WAM 2026 Wrapped" });
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(step()).toBe("2");
    fireEvent.keyDown(region, { key: "ArrowLeft" });
    expect(step()).toBe("1");

    const stage = screen.getByRole("heading", { name: "Halo, Rani" }).closest("[aria-live]") as HTMLElement;
    stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 600, right: 300, bottom: 600, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.click(stage, { clientX: 250 });
    expect(step()).toBe("2");
    fireEvent.click(stage, { clientX: 40 });
    expect(step()).toBe("1");
  });

  it("parts without data say so plainly, with no number", () => {
    render(<WrappedScreen data={SAMPLE_WRAPPED_EMPTY} />);
    next();
    expect(screen.getByRole("heading", { name: "Kehadiranmu belum tercatat" })).toBeTruthy();
    next();
    expect(screen.getByRole("heading", { name: "Momenmu belum terbaca" })).toBeTruthy();
    next();
    expect(screen.getByRole("heading", { name: "Data tim belum ada" })).toBeTruthy();
    next(); next();
    expect(screen.getByRole("img", { name: "Kartu WAM 2026 Wrapped: Rani" })).toBeTruthy();
  });

  it("a team with no score yet and missing numbers shows Belum ada", () => {
    render(<WrappedScreen data={{ ...SAMPLE_WRAPPED, team: { name: "OPUS", rank: null, mates: 4, points: 120, missions: 2, carbonKg: null, carbonAverageKg: null } }} />);
    next(); next(); next();
    expect(screen.queryByLabelText(/Peringkat/)).toBeNull();
    expect(screen.getByText("Klasemen kelompok belum dihitung.")).toBeTruthy();
    expect(screen.getAllByText("Belum ada")).toHaveLength(2);
  });

  it("plays the BOD video once there is one", () => {
    const { container } = render(<WrappedScreen data={{ ...SAMPLE_WRAPPED, video: { src: "/wam/bod.mp4", poster: null } }} />);
    next(); next(); next(); next();
    expect(container.querySelector("video")?.getAttribute("src")).toBe("/wam/bod.mp4");
    expect(screen.queryByText("Video segera hadir")).toBeNull();
  });
});

describe("Wrapped: kartu Beranda", () => {
  it("opens the Wrapped page", () => {
    render(<BerandaWrappedCard href="/wam2026/wrapped" />);
    expect(screen.getByRole("heading", { name: "Wrapped" })).toBeTruthy();
    expect(screen.getByText("Empat hari di Kota Batu, terangkum khusus untukmu.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Putar Wrapped" }).getAttribute("href")).toBe("/wam2026/wrapped");
  });
});
