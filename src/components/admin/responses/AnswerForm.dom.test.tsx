import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { RsvpRecord } from "@/lib/types";
import { ResponsesView } from "@/components/admin/responses/ResponseViews";

/* "Tambah jawaban" and "Ubah jawaban" on the RSVP page: the sheet, the guest list, needs only when coming, what is sent, and deleting. */
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); refresh.mockClear(); });

const EVENT = "10f3a511-2331-4000-8000-000000000001";
const now = "2026-12-02T07:00:00.000Z";
const answer = (over: Partial<RsvpRecord> = {}): RsvpRecord => ({ id: "r1", event_id: EVENT, name: "Contoh Tamu", organization: "PT Contoh", attendance: "yes", phone: "", email: "", has_allergy: false, allergy_details: "", created_at: now, ...over });
const guests = [{ id: "7a1d0000-0000-4000-8000-000000000001", name: "Contoh Ibu Sari" }];
function view(props: { canAdd?: boolean; openAdd?: boolean; items?: RsvpRecord[] } = {}) {
  const items = props.items ?? [answer()];
  return render(<ResponsesView eventId={EVENT} initial={{ items, total: items.length, page: 1, pageSize: 25 }} initialFilters={{ attendance: "", q: "" }} guests={guests} canAdd={props.canAdd ?? true} openAdd={props.openAdd} />);
}

it("marks an answer entered by the committee in the list; only that one can be changed", () => {
  view({ items: [answer({ source: "admin" }), answer({ id: "r2", name: "Tamu Lain", invitation_id: "x" })] });
  expect(screen.getByText("Diisi panitia")).toBeTruthy();
  expect(screen.getByText("Tautan pribadi")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: /^Ubah jawaban/ }).map(button => button.textContent)).toEqual(["Ubah jawaban Contoh Tamu"]);
});

it("Ubah jawaban opens the answer filled in and sends the change without key or link", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true, data: null, message: "Jawaban Contoh Tamu diperbarui." }), { status: 200 }));
  view({ items: [answer({ id: "11111111-0000-4000-8000-000000000001", source: "admin", party_size: 3, dietary: ["allergy"], has_allergy: true, allergy_details: "Kacang", invitation_id: guests[0].id })] });
  fireEvent.click(screen.getByRole("button", { name: "Ubah jawaban Contoh Tamu" }));
  const form = screen.getByRole("form", { name: "Ubah jawaban tamu" });
  expect(within(form).queryByLabelText("Dari daftar tamu (opsional)")).toBeNull();
  expect(within(form).getByText("3 orang")).toBeTruthy();
  expect((within(form).getByLabelText("Alergi apa?") as HTMLInputElement).value).toBe("Kacang");
  fireEvent.click(within(form).getByRole("radio", { name: "Tidak hadir" }));
  fireEvent.click(within(form).getByRole("button", { name: "Simpan perubahan" }));
  expect(await screen.findByText("Jawaban Contoh Tamu diperbarui.")).toBeTruthy();
  const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`/api/admin/events/${EVENT}/responses/11111111-0000-4000-8000-000000000001`);
  expect(init.method).toBe("PATCH");
  const body = JSON.parse(init.body as string);
  expect(body).toMatchObject({ attendance: "no", party_size: 1, dietary: [], access: [] });
  expect(body).not.toHaveProperty("idempotency_key");
  expect(body).not.toHaveProperty("invitation_id");
  expect(refresh).toHaveBeenCalled();
});

it("Hapus jawaban asks first, then deletes; Batal on the question keeps it", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true, data: null, message: "Jawaban dihapus." }), { status: 200 }));
  const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  view({ items: [answer({ id: "11111111-0000-4000-8000-000000000002", source: "admin" })] });
  fireEvent.click(screen.getByRole("button", { name: "Ubah jawaban Contoh Tamu" }));
  fireEvent.click(screen.getByRole("button", { name: "Hapus jawaban" }));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Hapus jawaban" }));
  expect(await screen.findByText("Jawaban dihapus.")).toBeTruthy();
  expect(ask.mock.calls[0][0]).toContain("Tidak bisa dibatalkan");
  expect((fetch.mock.calls[0][1] as RequestInit).method).toBe("DELETE");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(refresh).toHaveBeenCalled();
});

it("opens the sheet; food and access are asked only for a guest who comes", () => {
  view();
  fireEvent.click(screen.getByRole("button", { name: "Tambah jawaban" }));
  const form = screen.getByRole("form", { name: "Tambah jawaban tamu" });
  expect(within(form).getByText("Makanan khusus (opsional)")).toBeTruthy();
  fireEvent.click(within(form).getByRole("radio", { name: "Tidak hadir" }));
  expect(within(form).queryByText("Makanan khusus (opsional)")).toBeNull();
  expect(within(form).queryByRole("group", { name: "Jumlah orang" })).toBeNull();
});

it("picking a guest from the list fills the name; Simpan sends the answer and refreshes the list", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true, data: answer({ source: "admin" }), message: "Jawaban Contoh Ibu Sari disimpan." }), { status: 200 }));
  view({ openAdd: true });
  const form = screen.getByRole("form", { name: "Tambah jawaban tamu" });
  const save = within(form).getByRole("button", { name: "Simpan" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(within(form).getByLabelText("Dari daftar tamu (opsional)"), { target: { value: guests[0].id } });
  expect((within(form).getByLabelText("Nama tamu") as HTMLInputElement).value).toBe("Contoh Ibu Sari");
  fireEvent.change(within(form).getByLabelText("Instansi atau keluarga"), { target: { value: "Keluarga Sari" } });
  fireEvent.click(within(form).getByRole("button", { name: "Tambah orang" }));
  fireEvent.click(within(form).getByLabelText("Alergi"));
  fireEvent.change(within(form).getByLabelText("Alergi apa?"), { target: { value: "Kacang" } });
  fireEvent.click(save);
  expect((await screen.findByText("Jawaban Contoh Ibu Sari disimpan.")).getAttribute("role")).toBe("status");
  const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`/api/admin/events/${EVENT}/responses`);
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body as string)).toMatchObject({
    name: "Contoh Ibu Sari", organization: "Keluarga Sari", attendance: "yes", party_size: 2, dietary: ["allergy"], allergy_details: "Kacang",
    access: [], invitation_id: guests[0].id, idempotency_key: expect.stringMatching(/^[0-9a-f-]{36}$/),
  });
  expect(refresh).toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("shows the server's message next to the field it names", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: false, message: "Periksa isian.", fieldErrors: { phone: ["Periksa nomor telepon."] } }), { status: 422 }));
  view({ openAdd: true });
  const form = screen.getByRole("form", { name: "Tambah jawaban tamu" });
  fireEvent.change(within(form).getByLabelText("Nama tamu"), { target: { value: "Contoh Bapak Budi" } });
  fireEvent.change(within(form).getByLabelText("Instansi atau keluarga"), { target: { value: "PT Contoh" } });
  fireEvent.click(within(form).getByRole("button", { name: "Simpan" }));
  await waitFor(() => expect(within(form).getByText("Periksa nomor telepon.")).toBeTruthy());
  expect(within(form).getByRole("alert").textContent).toContain("Periksa isian.");
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("before the migration the form says which one it waits for and cannot save", () => {
  view({ openAdd: true, canAdd: false });
  const form = screen.getByRole("form", { name: "Tambah jawaban tamu" });
  expect(form.textContent).toContain("202612080001_rsvp_admin_entry.sql");
  fireEvent.change(within(form).getByLabelText("Nama tamu"), { target: { value: "Contoh Bapak Budi" } });
  fireEvent.change(within(form).getByLabelText("Instansi atau keluarga"), { target: { value: "PT Contoh" } });
  expect((within(form).getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
});
