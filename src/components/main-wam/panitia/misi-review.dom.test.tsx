// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MisiReviewItem } from "@/lib/main-wam/misi/panitia-review";
import { ToastProvider } from "../ui";

/* "Persetujuan Misi" on the panitia's phone: only what participants sent, and every tap is saved. */

const net = vi.hoisted(() => ({ calls: [] as [string, RequestInit & { json?: unknown } | undefined][], items: [] as unknown[] }));
vi.mock("@/components/main-wam/peserta/request", async importOriginal => ({
  ...(await importOriginal<typeof import("@/components/main-wam/peserta/request")>()),
  mwRequest: async (url: string, init?: RequestInit & { json?: unknown }) => { net.calls.push([url, init]); return { data: { items: net.items }, message: "Tersimpan." }; },
}));
const { MisiReviewScreen } = await import("./MisiReviewScreen");

const item = (id: string, over: Partial<MisiReviewItem> = {}): MisiReviewItem => ({ id, scope: "kelompok", title: `Misi ${id}`, points: 80, person: "Rani Contoh", group: "OPUS", submittedAt: "2027-01-06T03:00:00Z", hasPhoto: true, tagged: [], rules: [], note: "", ...over });
const show = (items: MisiReviewItem[]) => render(<ToastProvider><MisiReviewScreen initial={items} /></ToastProvider>);

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); net.calls = []; net.items = []; });

describe("Persetujuan Misi", () => {
  it("is empty while nothing waits: no sample rows", () => {
    show([]);
    expect(screen.getByText("Belum ada foto misi yang perlu diputuskan.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Setujui" })).toBeNull();
  });

  it("approves on the server and shows the queue that is left", async () => {
    net.items = [item("dua")];
    show([item("satu"), item("dua")]);
    fireEvent.click(screen.getAllByRole("button", { name: "Setujui" })[0]);
    await waitFor(() => expect(screen.queryByText("Misi satu")).toBeNull());
    expect(net.calls[0]).toEqual(["/api/wam/acara/kelola/misi/satu", { method: "POST", json: { status: "disetujui", note: "" } }]);
    expect(screen.getByText("Misi dua")).toBeTruthy();
  });

  it("says why the automatic check left the photo to a person", () => {
    show([item("satu", { note: "AI ragu: Foto terlalu gelap." }), item("dua")]);
    expect(screen.getAllByText(/Catatan pemeriksa otomatis/).map(line => line.textContent)).toEqual(["Catatan pemeriksa otomatis: AI ragu: Foto terlalu gelap."]);
  });

  it("asks why before it rejects", async () => {
    show([item("satu", { scope: "mandiri" })]);
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(net.calls).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Foto belum sesuai dengan misinya." }));
    await waitFor(() => expect(net.calls).toHaveLength(1));
    expect(net.calls[0][1]).toEqual({ method: "POST", json: { status: "ditolak", note: "Foto belum sesuai dengan misinya." } });
  });
});
