// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sampleLayar } from "@/lib/main-wam/layar-sample";

/* Lihat live on a participant's phone: the icon follows the panitia's switch, and the live page says when it was switched off. */

vi.mock("@/components/main-wam/shell", () => ({ ShellActions: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, ScreenContent: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
const { ParticipantLiveLink } = await import("./LiveLink");
const { LiveScreen } = await import("./LiveScreen");

const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok: status === 200, status, json: async () => body })));
const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("shows no icon until the panitia switches this game on, and takes it away again", async () => {
  answer(200, { ok: true, data: { games: ["karaoke"] } });
  render(<ParticipantLiveLink game="vote" initial={false} />);
  await later(60_000);
  expect(screen.queryByLabelText("Lihat live")).toBeNull();
  answer(200, { ok: true, data: { games: ["karaoke", "vote"] } });
  await later(60_000);
  expect(screen.getByLabelText("Lihat live")).toBeTruthy();
  answer(500, { ok: false });
  await later(60_000);
  expect(screen.getByLabelText("Lihat live")).toBeTruthy();
  answer(200, { ok: true, data: { games: [] } });
  await later(60_000);
  expect(screen.queryByLabelText("Lihat live")).toBeNull();
});

it("says the live page is closed when it is switched off while watching, and returns when it is on again", async () => {
  const view = sampleLayar("vote", new Date("2027-01-06T13:00:00Z"));
  answer(403, { ok: false });
  render(<LiveScreen initial={view} feedUrl="/live" />);
  expect(screen.queryByText("Lihat live sedang ditutup")).toBeNull();
  await later(10_000);
  expect(screen.getByText("Lihat live sedang ditutup")).toBeTruthy();
  answer(200, { ok: true, data: view });
  await later(10_000);
  expect(screen.queryByText("Lihat live sedang ditutup")).toBeNull();
});
