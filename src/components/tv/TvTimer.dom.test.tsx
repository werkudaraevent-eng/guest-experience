import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { sampleTvFeed } from "@/app/dev-preview/tv/sample";
import { TvBoard } from "./TvBoard";
import { TimerPins, TimerSlide } from "./TvTimer";

afterEach(() => { cleanup(); vi.useRealTimers(); });

const AT = "2026-11-10T14:00:00+07:00";
const at = Date.parse(AT);

/** The window a board is drawn for. */
function size(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
  Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 0 });
}
/** With TV_PLAYLIST_HTML set to a folder, the board is also written there as plain HTML with its stylesheets, to look at in a browser. */
function keep(name: string, container: HTMLElement) {
  const folder = process.env.TV_PLAYLIST_HTML;
  if (!folder) return;
  const sheets = ["src/components/pra-wam/pra-wam.module.css", "src/components/tv/tv.module.css"].map(file => readFileSync(file, "utf8")).join("\n");
  const html = container.innerHTML.replace(/_([A-Za-z][A-Za-z0-9]*)_[0-9a-f]{6}(?=[ "])/g, "$1");
  writeFileSync(`${folder}/${name}.html`, `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title><style>${sheets}</style></head><body style="margin:0">${html}</body></html>`);
}

describe("the countdown slide", () => {
  it("writes what it counts to, when, and the time left in boxes", () => {
    render(<TimerSlide title="Rapat Direksi" note="Ruang Nagapadma" at={AT} now={at - (3 * 3_600_000 + 44 * 60_000 + 40_000)} />);
    const slide = within(screen.getByRole("region", { name: "Hitung mundur: Rapat Direksi" }));
    expect(slide.getByRole("heading", { name: "Rapat Direksi" })).toBeTruthy();
    expect(slide.getByText("Selasa, 10 November · 14.00 WIB")).toBeTruthy();
    expect(slide.getByText("Ruang Nagapadma")).toBeTruthy();
    const boxes = slide.getAllByRole("listitem").map(item => item.textContent);
    expect(boxes).toEqual(["03jam", "44menit", "40detik"]);
  });

  it("moves a second a second by itself, and follows the board's clock when that moves", () => {
    vi.useFakeTimers();
    const { rerender } = render(<TimerSlide title="Rapat" note="" at={AT} now={at - 65_000} />);
    const boxes = () => screen.getAllByRole("listitem").map(item => item.textContent);
    expect(boxes()).toEqual(["01menit", "05detik"]);
    act(() => { vi.advanceTimersByTime(3_000); });
    expect(boxes()).toEqual(["01menit", "02detik"]);
    // The board's own clock (every ten seconds) takes over again.
    rerender(<TimerSlide title="Rapat" note="" at={AT} now={at - 30_000} />);
    expect(boxes()).toEqual(["00menit", "30detik"]);
  });

  it("says Waktunya when the time has come", () => {
    render(<TimerSlide title="Rapat" note="" at={AT} now={at + 1_000} />);
    expect(screen.getByRole("status").textContent).toBe("Waktunya");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});

describe("countdowns kept in a corner", () => {
  const timers = [
    { id: "k1", title: "Istirahat siang selesai", note: "", at: "2026-11-10T10:45:00+07:00", corner: "kiri-bawah" as const },
    { id: "k2", title: "Presentasi Tim Sales dan Marketing", note: "", at: AT, corner: "kanan-bawah" as const },
    { id: "k3", title: "Apel", note: "", at: "2026-11-10T10:20:00+07:00", corner: "kiri-bawah" as const },
  ];
  const now = Date.parse("2026-11-10T10:15:00+07:00");

  it("puts each in its corner, a box each with its name and the clock", () => {
    const { container } = render(<TimerPins timers={timers} now={now} />);
    const groups = [...container.querySelectorAll("[data-corner]")];
    expect(groups.map(group => group.getAttribute("data-corner"))).toEqual(["kiri-bawah", "kanan-bawah"]);
    expect(within(groups[0] as HTMLElement).getAllByRole("complementary").map(box => box.textContent)).toEqual(["Istirahat siang selesai30:00", "Apel05:00"]);
    expect(groups[1].textContent).toBe("Presentasi Tim Sales dan Marketing3:45:00");
  });

  it("stands beside the QR code when it shares the QR code's corner", () => {
    const { container } = render(<TimerPins timers={timers} now={now} qr="kiri-bawah" />);
    expect(container.querySelector("[data-corner='kiri-bawah']")?.hasAttribute("data-qr")).toBe(true);
    expect(container.querySelector("[data-corner='kanan-bawah']")?.hasAttribute("data-qr")).toBe(false);
  });
});

describe("the board with a countdown", () => {
  it("plays the countdown as a slide and keeps the corner boxes over it", () => {
    size(1920, 1080);
    const { container } = render(<TvBoard initial={sampleTvFeed({ isi: "hitung" })} />);
    keep("hitung-mundur-mendatar", container);
    expect(screen.getByRole("heading", { name: "Rapat Direksi" })).toBeTruthy();
    expect(screen.getByText("Ruang Nagapadma, lantai 3. Mohon hadir lima menit lebih awal.")).toBeTruthy();
    // 10.15 now, 14.00 target: 3 h 45 min.
    expect(screen.getAllByRole("listitem").map(item => item.textContent)).toEqual(["03jam", "45menit", "00detik"]);
    expect(screen.getByLabelText("Hitung mundur: Istirahat siang selesai").textContent).toBe("Istirahat siang selesai30:00");
    expect(screen.getByLabelText("Hitung mundur: Presentasi Tim Sales dan Marketing").textContent).toBe("Presentasi Tim Sales dan Marketing1:15:00");
  });

  it("draws for a TV standing up as well", () => {
    size(1080, 1920);
    const { container } = render(<TvBoard initial={sampleTvFeed({ isi: "hitung" })} />);
    keep("hitung-mundur-tegak", container);
    expect(container.querySelector("main")?.getAttribute("data-orientation")).toBe("tegak");
  });
});

describe("the looks of a countdown slide", () => {
  const AT = "2026-12-16T14:00:00+07:00", NOW = Date.parse("2026-12-16T13:30:00+07:00"), FROM = "2026-12-16T13:00:00+07:00";
  it("draws digits by default, with no picture", () => {
    const { container } = render(<TimerSlide title="Rapat Direksi" note="" at={AT} now={NOW} />);
    expect(container.querySelector("section")?.getAttribute("data-style")).toBe("digital");
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });
  it("draws an hourglass beside the numbers", () => {
    const { container } = render(<TimerSlide title="Rapat Direksi" note="" at={AT} now={NOW} style="jam_pasir" from={FROM} />);
    expect(container.querySelector("section")?.getAttribute("data-style")).toBe("jam_pasir");
    expect(container.querySelector("svg")).toBeTruthy();
    expect(screen.getByLabelText("30 menit lagi").textContent).toBe("30:00");
  });
  it("draws a dial whose coloured part is the time left", () => {
    const { container } = render(<TimerSlide title="Rapat Direksi" note="" at={AT} now={NOW} style="analog" from={FROM} />);
    expect(container.querySelector("section")?.getAttribute("data-style")).toBe("analog");
    // Half the time is left: the coloured part runs from twelve to six o'clock.
    expect(container.querySelector("path")?.getAttribute("d")).toBe("M100 100 L100 16 A84 84 0 0 1 100.00 184.00 Z");
  });
  it("lays the countdown over its own picture", () => {
    const { container } = render(<TimerSlide title="Rapat Direksi" note="" at={AT} now={NOW} bg="/api/tv/image/latar" />);
    expect(container.querySelector("section")?.hasAttribute("data-bg")).toBe(true);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/api/tv/image/latar");
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("");
  });
  it("says Waktunya and empties the hourglass once the time has come", () => {
    const { container } = render(<TimerSlide title="Rapat Direksi" note="" at={AT} now={Date.parse(AT)} style="jam_pasir" from={FROM} />);
    expect(screen.getByRole("status").textContent).toBe("Waktunya");
    expect(container.querySelector("line")).toBeNull();
  });
});
