import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Invitation } from "@/lib/hosting/invitation";
import { GuestInvitation } from "./GuestInvitation";

/* A guest's own invitation: opened once, answers save at once, and a broken link says so plainly. */
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const TOKEN = "a".repeat(32);
const base: Invitation = { guest: "Andi Contoh", mode: "orang", title: "Kunjungan PT Maju Bersama", date: "2026-12-10", time: "10:00", endTime: "12:00", place: "Kantor Werkudara", host: "Dita Contoh", minisite: "lengkap" };
const ok = (data: Invitation) => new Response(JSON.stringify({ ok: true, data, message: "ok" }), { status: 200, headers: { "Content-Type": "application/json" } });
const fetcher = (answers: (body: Record<string, unknown>) => Invitation) => vi.fn(async (_url: string, init?: RequestInit) => ok(answers(JSON.parse(String(init?.body ?? "{}")))));

it("tells the server once that it was opened, and shows when, where and who", async () => {
  const fetchMock = fetcher(() => base);
  vi.stubGlobal("fetch", fetchMock);
  render(<GuestInvitation token={TOKEN} invitation={base} message="" />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ kind: "open" });
  expect(fetchMock.mock.calls[0][0]).toBe(`/api/hosting/tamu/${TOKEN}`);
  expect(screen.getByRole("heading", { level: 1, name: "Kunjungan PT Maju Bersama" })).toBeTruthy();
  expect(screen.getByText("Andi Contoh")).toBeTruthy();
  expect(screen.getByText("Kam, 10 Des")).toBeTruthy();
  expect(screen.getByText("10.00 - 12.00 WIB")).toBeTruthy();
  expect(screen.getByText("Tuan rumah: Dita Contoh")).toBeTruthy();
});

it("saves a reply at once and hides the food form for someone who cannot come", async () => {
  const fetchMock = fetcher(body => body.kind === "rsvp" ? { ...base, rsvp: body.answer as "ya" | "tidak" } : base);
  vi.stubGlobal("fetch", fetchMock);
  render(<GuestInvitation token={TOKEN} invitation={base} message="" />);
  expect(screen.getByRole("heading", { name: "Ada kebutuhan makanan?" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tidak bisa hadir" }));
  await waitFor(() => expect(screen.getByText(/Terima kasih sudah memberi kabar/)).toBeTruthy());
  expect(screen.queryByRole("heading", { name: "Ada kebutuhan makanan?" })).toBeNull();
  expect(screen.getByRole("button", { name: "Tidak bisa hadir" }).getAttribute("aria-pressed")).toBe("true");
});

it("asks what the allergy is before saving, then sends the food answer", async () => {
  const fetchMock = fetcher(body => body.kind === "food" ? { ...base, food: (body as { food: Invitation["food"] }).food } : base);
  vi.stubGlobal("fetch", fetchMock);
  render(<GuestInvitation token={TOKEN} invitation={base} message="" />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Saya punya alergi makanan" }));
  fireEvent.click(screen.getByRole("button", { name: "Simpan jawaban" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Tulis alergi apa.");
  fireEvent.change(screen.getByLabelText("Alergi apa?"), { target: { value: "udang" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan jawaban" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Tersimpan" })).toBeTruthy());
  const sent = fetchMock.mock.calls.map(call => JSON.parse(String(call[1]?.body))).find(body => body.kind === "food");
  expect(sent).toEqual({ kind: "food", food: { needs: ["allergy"], allergy: "udang" } });
});

it("does not ask about food on a guide-only invitation", () => {
  vi.stubGlobal("fetch", fetcher(() => base));
  render(<GuestInvitation token={TOKEN} invitation={{ ...base, minisite: "panduan" }} message="" />);
  expect(screen.queryByRole("heading", { name: "Ada kebutuhan makanan?" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Bisa hadir?" })).toBeTruthy();
});

it("says plainly when the link is not an invitation, and never calls the server", () => {
  const fetchMock = fetcher(() => base);
  vi.stubGlobal("fetch", fetchMock);
  render(<GuestInvitation token="nope" invitation={null} message="Undangan tidak ditemukan. Minta tautan baru dari yang mengundang Anda." />);
  expect(screen.getByRole("heading", { name: "Undangan belum bisa dibuka" })).toBeTruthy();
  expect(screen.getByText(/Minta tautan baru/)).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
});
