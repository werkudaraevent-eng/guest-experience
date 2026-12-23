import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { SnacksView } from "@/lib/main-wam/navigator-cemilan";
import { mainWamApi } from "@/lib/routes";
import { NavigatorNoteCard, NOTE_SAVE_DELAY_MS } from "./NavigatorNoteCard";
import { SnacksScreen } from "./SnacksScreen";

/* Navigator WAM as people use it: Catatanku on Detail sesi (only for a Navigator, saves itself) and Cemilan peserta. */

const reads: string[] = [];
vi.mock("@/lib/server/main-wam/navigator/notes", () => ({
  readNavigatorNote: async (who: string, session: string) => { reads.push(`${who}:${session}`); return { state: "ready", body: "Cek meja", updatedAt: null }; },
}));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }), usePathname: () => "/wam2026/navigator/cemilan" }));

const { NavigatorNoteSlot } = await import("./NavigatorNoteSlot");

const SESSION = "33333333-3333-4333-8333-333333333333";
const NAVIGATOR = { id: "11111111-1111-4111-8111-111111111111", position: "Intern Finance" };

beforeEach(() => { reads.length = 0; refresh.mockClear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("Catatanku: only for a Navigator", () => {
  it("draws nothing and reads nothing for a participant, an internal auditor, or a sample session", async () => {
    expect(await NavigatorNoteSlot({ sessionId: SESSION, viewer: { id: "p", position: "Creative Designer" } })).toBeNull();
    expect(await NavigatorNoteSlot({ sessionId: SESSION, viewer: { id: "p", position: "Internal Audit" } })).toBeNull();
    expect(await NavigatorNoteSlot({ sessionId: SESSION, viewer: { id: "p" } })).toBeNull();
    expect(await NavigatorNoteSlot({ sessionId: "sample-1", viewer: NAVIGATOR })).toBeNull();
    expect(reads).toEqual([]);
  });

  it("draws the card with the Navigator's own note", async () => {
    const slot = await NavigatorNoteSlot({ sessionId: SESSION, viewer: NAVIGATOR });
    expect(reads).toEqual([`${NAVIGATOR.id}:${SESSION}`]);
    render(<>{slot}</>);
    expect(screen.getByRole("region", { name: "Catatanku" })).toBeTruthy();
    expect((screen.getByLabelText("Catatanku untuk sesi ini") as HTMLTextAreaElement).value).toBe("Cek meja");
    expect(screen.getByRole("status").textContent).toBe("Tersimpan");
  });
});

describe("Catatanku: saves itself", () => {
  const ok = () => new Response(JSON.stringify({ ok: true, data: {}, message: "Catatan tersimpan." }), { status: 200, headers: { "content-type": "application/json" } });

  it("saves a moment after typing stops, once, then says Tersimpan", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetcher);
    render(<NavigatorNoteCard sessionId={SESSION} initial={{ state: "ready", body: "", updatedAt: null }} />);
    const field = screen.getByLabelText("Catatanku untuk sesi ini") as HTMLTextAreaElement;
    expect(field.maxLength).toBe(1000);
    expect(screen.getByRole("status").textContent).toBe("");
    fireEvent.change(field, { target: { value: "Cek" } });
    fireEvent.change(field, { target: { value: "Cek meja kelompok" } });
    expect(screen.getByRole("status").textContent).toBe("Menyimpan");
    await act(async () => { vi.advanceTimersByTime(NOTE_SAVE_DELAY_MS - 1); });
    expect(fetcher).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(mainWamApi.navigatorNote(SESSION));
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ body: "Cek meja kelompok" });
    expect(screen.getByRole("status").textContent).toBe("Tersimpan");
  });

  it("saves at once when the field is left, and offers Coba lagi when the save fails", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ ok: false, message: "Gagal" }), { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    render(<NavigatorNoteCard sessionId={SESSION} initial={{ state: "ready", body: "", updatedAt: null }} />);
    const field = screen.getByLabelText("Catatanku untuk sesi ini");
    fireEvent.change(field, { target: { value: "Bawa kantong sampah" } });
    await act(async () => { fireEvent.blur(field); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toBe("Belum tersimpan.");
    fetcher.mockImplementation(async () => ok());
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Coba lagi" })); });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status").textContent).toBe("Tersimpan");
    expect(screen.queryByRole("button", { name: "Coba lagi" })).toBeNull();
  });

  it("shows a short line instead of the field before the migration or when the note could not be read", () => {
    const { rerender } = render(<NavigatorNoteCard sessionId={SESSION} initial={{ state: "waiting" }} />);
    expect(screen.getByText("Catatanku menunggu pembaruan sistem.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    rerender(<NavigatorNoteCard sessionId={SESSION} initial={{ state: "failed" }} />);
    expect(screen.getByText("Catatanku belum bisa dimuat. Buka lagi sesi ini nanti.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("Cemilan peserta", () => {
  const view: SnacksView = {
    state: "ok", participants: 3, answered: 2, pickers: 2,
    tally: [{ option: "Kopi", count: 2 }, { option: "Buah potong", count: 1 }, { option: "Teh", count: 0 }],
    people: [
      { id: "a", name: "Ani Contoh", department: "Finance", photo: null, favourite: "Contoh: martabak manis", picks: ["Kopi", "Buah potong"] },
      { id: "b", name: "Budi Contoh", department: "Creative", photo: null, favourite: "", picks: ["Kopi"] },
      { id: "c", name: "Citra Contoh", department: "Event", photo: null, favourite: "", picks: [] },
    ],
  };

  it("Rekap: each pick most first, out of the people who picked, with how many answered", () => {
    render(<SnacksScreen view={view} />);
    expect(screen.getByRole("radio", { name: "Rekap" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("2 dari 3 peserta menjawab")).toBeTruthy();
    const bars = screen.getAllByRole("progressbar");
    expect(bars.map(bar => bar.getAttribute("aria-label"))).toEqual(["Kopi", "Buah potong", "Teh"]);
    expect(bars.map(bar => [bar.getAttribute("aria-valuenow"), bar.getAttribute("aria-valuemax"), bar.getAttribute("aria-valuetext")]))
      .toEqual([["2", "2", "2 orang"], ["1", "2", "1 orang"], ["0", "2", "0 orang"]]);
  });

  it("Per orang: each person's own words and picks as chips, a search by name, and no match", () => {
    render(<SnacksScreen view={view} />);
    fireEvent.click(screen.getByRole("radio", { name: "Per orang" }));
    const list = screen.getByLabelText("Per orang");
    expect(within(list).getByText("“Contoh: martabak manis”")).toBeTruthy();
    const picks = within(list).getAllByRole("list", { name: "Pilihan cemilan dan minuman" });
    expect(picks.map(row => within(row).getAllByRole("listitem").map(item => item.textContent))).toEqual([["Kopi", "Buah potong"], ["Kopi"]]);
    expect(within(list).getByText("Belum mengisi")).toBeTruthy();
    const search = screen.getByRole("searchbox", { name: "Cari nama peserta" });
    fireEvent.change(search, { target: { value: "budi" } });
    expect(within(screen.getByLabelText("Per orang")).getAllByText(/Contoh$/).map(node => node.textContent)).toEqual(["Budi Contoh"]);
    fireEvent.change(search, { target: { value: "tidak ada" } });
    expect(screen.getByText("Tidak ada nama yang cocok.")).toBeTruthy();
  });

  it("says so when nobody answered yet, before the questionnaire, and when it could not be loaded", () => {
    const { rerender } = render(<SnacksScreen view={{ ...view, answered: 0, pickers: 0, tally: [] }} />);
    expect(screen.getByText("Belum ada jawaban cemilan")).toBeTruthy();
    rerender(<SnacksScreen view={{ state: "waiting" }} />);
    expect(screen.getByText("Kuesioner belum tersedia")).toBeTruthy();
    rerender(<SnacksScreen view={{ state: "failed" }} />);
    expect(screen.getByText("Cemilan peserta belum bisa dimuat")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Muat ulang" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
