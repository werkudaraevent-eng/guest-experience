import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProofTest } from "./ProofTest";
import type { AiProviderView } from "@/lib/ai/settings";

const google: AiProviderView = { provider: "google", hasKey: true, keyHint: "abcd", keyBroken: false, model: "gemini-x", effort: "low", enabled: true, priority: 0, baseUrl: "", label: "", test: null, updatedAt: null };
const context = { today: "2026-12-09", backdateDays: null, programStart: "2026-05-22", sports: [{ code: "sport.running", name: "Lari" }], daily: [] };
const item = (id: string, kcal: number) => ({ id, typeName: "Lari", photoKeys: ["wellbeing/a.jpg"], truth: { code: "sport.running", date: "2026-11-20", time: null, steps: null, kcal, minutes: 30 } });
const run = (id: string, kcal: number) => ({
  id, photos: ["https://r2.example/a.jpg"], ok: true, reason: "", provider: "google", model: "gemini-x", ms: 2000, secondLook: id === "b",
  reading: { kind: "sport", code: "sport.running", date: "2026-11-20", time: null, steps: null, kcal, minutes: 30, title: null, sure: {}, quotes: { kcal: `${kcal} kcal` }, dropped: [] },
  verdicts: { code: "cocok", date: "cocok", kcal: kcal === 400 ? "cocok" : "beda", minutes: "cocok" },
});

let bodies: Record<string, unknown>[] = [];
beforeEach(() => {
  bodies = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit = {}) => {
    const body = JSON.parse(init.body as string);
    bodies.push(body);
    const data = body.action === "sample"
      ? { items: [item("a", 400), item("b", 500)], context }
      : run(body.id, body.id === "a" ? 400 : 450);
    return new Response(JSON.stringify({ ok: true, data, message: "" }), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("samples, reads each activity with the chosen provider and effort, and scores each field", async () => {
  render(<ProofTest providers={[google]} />);
  fireEvent.click(screen.getByRole("checkbox", { name: /pembaca lama/ }));
  fireEvent.change(screen.getByLabelText("Penyedia"), { target: { value: "google" } });
  fireEvent.change(screen.getByLabelText("Effort"), { target: { value: "high" } });
  fireEvent.click(screen.getByRole("button", { name: "Mulai uji" }));
  await waitFor(() => expect(screen.getByText("2 dari 2 selesai.")).toBeTruthy());
  expect(bodies[0]).toEqual({ action: "sample", count: 20, filter: "semua" });
  expect(bodies[1]).toEqual({ action: "run", id: "a", provider: "google", effort: "high" });
  const kcalRow = screen.getByRole("row", { name: /Kalori/ });
  expect(kcalRow.textContent).toContain("50%");
  expect(kcalRow.textContent).toContain("1/2");
  expect(screen.getByRole("row", { name: /Kegiatan/ }).textContent).toContain("100%");
  expect(screen.getByText(/dibaca ulang lebih teliti: 1/)).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox", { name: "Hanya yang meleset" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByText("“450 kcal”")).toBeTruthy();
});

it("cannot start without a ready provider", () => {
  render(<ProofTest providers={[]} />);
  expect(screen.getByText(/Uji butuh satu penyedia yang siap/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Mulai uji" }) as HTMLButtonElement).disabled).toBe(true);
});
