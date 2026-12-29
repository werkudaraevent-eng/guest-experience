import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { LangProvider } from "@/components/main-wam/i18n";
import type { OlympicsResults } from "@/lib/main-wam/nilai";
import { closedToNavigator } from "@/lib/main-wam/navigator-pages";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { OlympicsResultsScreen } from "./OlympicsResultsScreen";

/* Hasil WAM Olympics on a participant's phone. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/olympics" }));
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const team = (number: number) => ({ id: `g${number}`, number, name: `Tim ${number}` });
const none: OlympicsResults["sports"][number]["winners"] = [null, null, null];
const start: OlympicsResults = { sports: [{ id: "badminton", name: "Badminton", winners: [team(2), team(5), team(1)] }, { id: "basket", name: "Basket", winners: none }] };
const rows = (sport: string) => within(screen.getByRole("region", { name: sport })).queryAllByRole("listitem").map(item => item.textContent);

describe("Hasil WAM Olympics", () => {
  it("shows the juara of each sport, says which has none yet, and never a sum", async () => {
    vi.useRealTimers();
    const { container } = render(<main><OlympicsResultsScreen initial={start} /></main>);
    expect(rows("Badminton")).toEqual(["Juara 1Tim 2", "Juara 2Tim 5", "Juara 3Tim 1"]);
    expect(within(screen.getByRole("region", { name: "Basket" })).getByText("Belum ada hasil")).toBeTruthy();
    expect(container.textContent).not.toMatch(/juara umum|poin|\+\d/i);
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false } } });
    expect(violations.map(item => item.id)).toEqual([]);
  });

  it("shows the next sport by itself, and keeps what it has when a read fails", async () => {
    const next: OlympicsResults = { sports: [start.sports[0], { ...start.sports[1], winners: [team(3), null, null] }] };
    const mock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, data: next }) }) as unknown as Response);
    vi.stubGlobal("fetch", mock);
    render(<OlympicsResultsScreen initial={start} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(41_000); });
    expect(mock).toHaveBeenCalledWith(mainWamApi.olympicsResults, expect.anything());
    expect(rows("Basket")).toEqual(["Juara 1Tim 3"]);
    mock.mockRejectedValue(new Error("offline"));
    await act(async () => { await vi.advanceTimersByTimeAsync(41_000); });
    expect(screen.getByText("Belum bisa memuat hasil terbaru. Dicoba lagi otomatis.")).toBeTruthy();
    expect(rows("Basket")).toEqual(["Juara 1Tim 3"]);
  });

  it("is a detail screen of Agenda, open to a Navigator, in both languages", () => {
    expect(mainWamScreen(mainWamPath.olympicsResults)).toMatchObject({ tab: "agenda", level: "detail", title: "Hasil WAM Olympics", back: { title: "Agenda" } });
    expect(closedToNavigator(mainWamPath.olympicsResults)).toBe(false);
    render(<LangProvider lang="en"><OlympicsResultsScreen initial={start} /></LangProvider>);
    expect(rows("Badminton")[0]).toBe("Place 1Tim 2");
  });
});
