import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AiSettings } from "./AiSettings";
import type { AiProviderView, AiSettingsView } from "@/lib/ai/settings";

const view = (provider: AiProviderView["provider"], patch: Partial<AiProviderView> = {}): AiProviderView => ({
  provider, hasKey: false, keyHint: null, keyBroken: false, model: "", effort: "low", enabled: true, priority: 0, baseUrl: "", label: "", test: null, updatedAt: null, ...patch,
});
const settings = (providers: AiProviderView[], migrated = true): AiSettingsView => ({ providers, migrated });
const fresh = () => settings([view("anthropic"), view("google"), view("openai"), view("compatible")]);

let calls: { url: string; method: string; body: Record<string, unknown> | null }[] = [];
let reply: (url: string, body: Record<string, unknown> | null) => { data: unknown; message: string; status?: number };
beforeEach(() => {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const body = init.body ? JSON.parse(init.body as string) : null;
    calls.push({ url, method: init.method ?? "GET", body });
    const { data, message, status = 200 } = reply(url, body);
    return new Response(JSON.stringify(status < 400 ? { ok: true, data, message } : { ok: false, message }), { status, headers: { "Content-Type": "application/json" } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const card = (name: string) => screen.getByRole("region", { name });

it("saves a key, model and effort; afterwards only the last 4 characters show", async () => {
  reply = () => ({ data: settings([view("anthropic", { hasKey: true, keyHint: "wxyz", model: "claude-haiku-5-5", effort: "none" }), view("google"), view("openai"), view("compatible")]), message: "Pengaturan Claude disimpan." });
  render(<AiSettings initial={fresh()} />);
  expect(screen.getByText(/Belum ada penyedia yang siap/)).toBeTruthy();
  const claude = within(card("Claude"));
  fireEvent.change(claude.getByLabelText("Kunci API"), { target: { value: "sk-ant-api03-secret-wxyz" } });
  fireEvent.change(claude.getByLabelText("Model"), { target: { value: "claude-haiku-5-5" } });
  fireEvent.click(claude.getByRole("radio", { name: "Langsung" }));
  expect(claude.getByText(/Paling cepat dan murah/)).toBeTruthy();
  fireEvent.click(claude.getByRole("button", { name: /Simpan/ }));
  expect(await claude.findByText("Pengaturan Claude disimpan.")).toBeTruthy();
  expect(calls[0]).toMatchObject({ url: "/api/admin/ai", method: "PUT", body: { provider: "anthropic", key: "sk-ant-api03-secret-wxyz", model: "claude-haiku-5-5", effort: "none" } });
  expect(claude.getByText("••••wxyz")).toBeTruthy();
  expect(screen.queryByDisplayValue(/secret/)).toBeNull();
  expect(claude.getByText("Aktif")).toBeTruthy();
  expect(screen.getByText(/claude-haiku-5-5 · Langsung/)).toBeTruthy();
});

it("refuses a short key and a private Lainnya address before sending", () => {
  reply = () => ({ data: fresh(), message: "" });
  render(<AiSettings initial={fresh()} />);
  const claude = within(card("Claude"));
  fireEvent.change(claude.getByLabelText("Kunci API"), { target: { value: "sk-1" } });
  expect(claude.getByText(/terlalu pendek/)).toBeTruthy();
  expect((claude.getByRole("button", { name: /Simpan/ }) as HTMLButtonElement).disabled).toBe(true);
  const other = within(card("Lainnya"));
  fireEvent.change(other.getByLabelText("Alamat API"), { target: { value: "https://192.168.1.10/v1" } });
  expect(other.getByText(/jaringan dalam/)).toBeTruthy();
  expect(calls).toHaveLength(0);
});

it("moves a provider up, and tests it", async () => {
  const google = view("google", { hasKey: true, keyHint: "1234", model: "gemini-3-flash" });
  reply = url => url === "/api/admin/ai/test"
    ? { data: { ok: true, note: "Tersambung dan bisa membaca gambar · 1,2 dtk", settings: settings([{ ...google, test: { at: "2026-12-09T03:00:00Z", ok: true, note: "Tersambung dan bisa membaca gambar · 1,2 dtk" } }, view("anthropic"), view("openai"), view("compatible")]) }, message: "Tes berhasil." }
    : { data: settings([google, view("anthropic"), view("openai"), view("compatible")]), message: "Urutan penyedia disimpan." };
  render(<AiSettings initial={settings([view("anthropic"), google, view("openai"), view("compatible")])} />);
  fireEvent.click(screen.getByRole("button", { name: "Naikkan Gemini" }));
  expect(await screen.findByText("Urutan penyedia disimpan.")).toBeTruthy();
  expect(calls[0].body).toEqual({ order: ["google", "anthropic", "openai", "compatible"] });
  expect(within(screen.getAllByRole("listitem")[0]).getByText("Gemini")).toBeTruthy();
  fireEvent.click(within(card("Gemini")).getByRole("button", { name: /Tes/ }));
  expect(await screen.findByText(/Tes berhasil: Tersambung dan bisa membaca gambar/)).toBeTruthy();
  expect(calls[1]).toMatchObject({ url: "/api/admin/ai/test", body: { provider: "google" } });
});

it("deletes a key only after confirming", async () => {
  const openai = view("openai", { hasKey: true, keyHint: "9876", model: "gpt-5-mini" });
  reply = () => ({ data: settings([view("anthropic"), view("google"), view("openai"), view("compatible")]), message: "Kunci OpenAI dihapus." });
  render(<AiSettings initial={settings([view("anthropic"), view("google"), openai, view("compatible")])} />);
  const box = within(card("OpenAI"));
  fireEvent.click(box.getByRole("button", { name: "Lainnya untuk OpenAI" }));
  fireEvent.click(box.getByRole("menuitem", { name: /Hapus kunci/ }));
  expect(calls).toHaveLength(0);
  expect(box.getByText("Hapus kunci OpenAI?")).toBeTruthy();
  fireEvent.click(box.getByRole("button", { name: /^Hapus kunci$/ }));
  await waitFor(() => expect(calls[0]?.body).toEqual({ provider: "openai", clearKey: true }));
  expect(await box.findByText("Kunci OpenAI dihapus.")).toBeTruthy();
  expect(box.getByLabelText("Kunci API")).toBeTruthy();
});

it("waits for the migration", () => {
  reply = () => ({ data: null, message: "" });
  render(<AiSettings initial={settings(fresh().providers, false)} />);
  expect(screen.getByText(/menunggu migrasi/)).toBeTruthy();
  for (const toggle of screen.getAllByRole("switch")) expect((toggle as HTMLInputElement).disabled).toBe(true);
});
