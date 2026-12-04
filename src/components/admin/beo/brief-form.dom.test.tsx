import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { emptyBrief, type BriefState, type HostingBrief } from "@/lib/hosting-brief";
import { createSeedEvent } from "@/lib/seed-event";
import { BriefForm } from "@/components/admin/beo/BriefForm";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const event = { ...createSeedEvent(), event_kind: "kunjungan" as const };

function Harness({ initial }: { initial: BriefState }) {
  const [brief, setBrief] = useState<HostingBrief>(initial.brief);
  return <BriefForm event={event} places={["Pantry", "Communal Space", "Vasuki"]} initial={initial} brief={brief} onChange={setBrief} />;
}
const json = (data: unknown, message = "ok") => new Response(JSON.stringify({ ok: true, data, message }), { status: 200 });

it("asks how many guests come and gives each a card with name, address, position and WhatsApp", () => {
  render(<Harness initial={{ brief: emptyBrief(), version: 0, migrated: true }} />);
  expect(screen.getAllByLabelText("Nama lengkap")).toHaveLength(1);
  fireEvent.click(within(screen.getByRole("group", { name: "Jumlah tamu" })).getByRole("button", { name: "3" }));
  expect(screen.getAllByLabelText("Nama lengkap")).toHaveLength(3);
  expect(screen.getAllByLabelText("Dipanggil")).toHaveLength(3);
  expect(screen.getAllByLabelText("Jabatan & perusahaan")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "Hapus tamu 2" }));
  expect(screen.getAllByLabelText("Nama lengkap")).toHaveLength(2);
  fireEvent.change(screen.getAllByLabelText("Nomor WhatsApp (opsional)")[0], { target: { value: "12" } });
  expect(screen.getByText(/Gunakan nomor HP Indonesia/)).toBeTruthy();
  for (const label of ["Sarapan", "Early dinner", "Makan malam"]) expect(screen.getByRole("button", { name: label })).toBeTruthy();
  const places = screen.getByRole("group", { name: "Lokasi makan" });
  fireEvent.click(within(places).getByRole("button", { name: "Vasuki" }));
  expect(within(places).getByRole("button", { name: "Vasuki" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.change(screen.getByLabelText("Tambah tempat lain"), { target: { value: "Bale Raos" } });
  fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
  expect(within(places).getByRole("button", { name: "Bale Raos" }).getAttribute("aria-pressed")).toBe("true");
  expect((screen.getByLabelText("Tambah tempat lain") as HTMLInputElement).value).toBe("");
});

it("offers an earlier visit of the same number, and fills the guest from it", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(json([{ phone: "6281234567890", event_id: "x", title: "Kunjungan PT Sinar", starts_at: "2026-11-02T03:00:00Z", guest: { name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur" }, relation: "client", history: "", food_likes: "Kerupuk udang", interests: "", comfort: "" }]));
  render(<Harness initial={{ brief: emptyBrief(), version: 0, migrated: true }} />);
  const phone = screen.getByLabelText("Nomor WhatsApp (opsional)");
  fireEvent.change(phone, { target: { value: "0812 3456 7890" } });
  fireEvent.blur(phone);
  fireEvent.click(await screen.findByRole("button", { name: "Pakai data lama" }));
  expect((screen.getByLabelText("Nama lengkap") as HTMLInputElement).value).toBe("Budi Hartono");
  expect((screen.getByLabelText("Makanan kesukaan (opsional)") as HTMLInputElement).value).toBe("Kerupuk udang");
  expect(screen.getByRole("button", { name: "Klien" }).getAttribute("aria-pressed")).toBe("true");
  const [, init] = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
  expect(JSON.parse(String(init.body))).toEqual({ phones: ["6281234567890"] });
});

it("after saving: invitations for guests not yet on the list, and the next step to the page", async () => {
  const brief = { ...emptyBrief(), guests: [{ name: "Budi Hartono", preferred: "Pak Budi", position: "", phone: "6281234567890" }, { name: "Sari Dewi", preferred: "", position: "", phone: "" }] };
  const fetch = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(json({ invitations: [{ id: "i1", name: "Pak Budi", phone: "6281234567890" }] }))
    .mockResolvedValueOnce(json([{ id: "i2" }]));
  render(<Harness initial={{ brief, version: 2, migrated: true }} />);
  expect(screen.getByRole("link", { name: /Lanjut: isi halaman kunjungan/ }).getAttribute("href")).toBe(`/admin/acara/${event.code || event.id}`);
  fireEvent.click(screen.getByRole("button", { name: "Buat undangan untuk 2 tamu" }));
  expect(await screen.findByText(/1 undangan pribadi dibuat; 1 tamu sudah punya/)).toBeTruthy();
  const [, init] = fetch.mock.calls[1] as [string, RequestInit];
  expect(JSON.parse(String(init.body))).toEqual({ rows: [{ name: "Sari Dewi", phone: null, party_size_max: 1 }] });
});
