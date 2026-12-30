import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/main-wam/ui";
import { announceSample } from "@/app/dev-preview/wam2026/panitia/sample";
import { mainWamPath } from "@/lib/routes";
import { PanitiaApiContext, type PanitiaApi } from "./api";
import { AnnounceForm } from "./AnnounceForm";

/* Pengumuman baru with a choice (21c): Jawaban peserta, the options in their sheet, Tutup pilihan, and what Kirim sends. */

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/wam2026/kelola/pengumuman" }));

const NOW = "2027-01-05T10:28:00+07:00";
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => {
  window.history.replaceState(null, "", "/wam2026/kelola/pengumuman");
  // The form checks the closing time against the later of its own clock and the phone's.
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(NOW));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function fakeApi(): PanitiaApi {
  return {
    announce: vi.fn(async () => ({ id: "00000000-0000-4000-8050-000000000009", count: 57, audience: "Semua peserta", delivery: null })),
    announceTest: vi.fn(async () => ({ sent: 1, failed: 0, phones: 1 })),
    refresh: vi.fn(),
    navigate: vi.fn(),
  } as unknown as PanitiaApi;
}
const settle = (ms = 40) => act(() => new Promise<void>(resolve => { window.setTimeout(resolve, ms); }));
const draw = (api: PanitiaApi) => render(<ToastProvider><PanitiaApiContext.Provider value={api}>
  <AnnounceForm {...announceSample} sent={[]} now={NOW} />
</PanitiaApiContext.Provider></ToastProvider>);

async function addOption(label: string, detail = "", stock?: number) {
  fireEvent.click(screen.getByRole("button", { name: "Tambah pilihan" }));
  await settle();
  const sheet = screen.getByRole("dialog", { name: "Pilihan baru" });
  fireEvent.change(within(sheet).getByLabelText("Nama pilihan"), { target: { value: label } });
  if (detail) fireEvent.change(within(sheet).getByLabelText(/Keterangan/), { target: { value: detail } });
  if (stock !== undefined) {
    fireEvent.click(within(sheet).getByRole("radio", { name: "Terbatas" }));
    fireEvent.change(within(sheet).getByLabelText("Jumlah tempat"), { target: { value: String(stock) } });
  }
  fireEvent.click(within(sheet).getByRole("button", { name: "Simpan pilihan" }));
  await settle();
}

describe("Pengumuman baru with a choice (21c)", () => {
  it("is a plain announcement by default and sends no choice", async () => {
    const api = fakeApi();
    draw(api);
    expect((screen.getByRole("radio", { name: "Tanpa pilihan, pengumuman biasa" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText("Tutup pilihan")).toBeNull();
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Kumpul di lobi" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Kirim" }));
    await screen.findByRole("dialog", { name: "Pengumuman terkirim" });
    expect(api.announce).toHaveBeenCalledWith({ title: "Kumpul di lobi", body: "", audience: { type: "semua" }, pinnedUntil: null });
    expect(screen.queryByRole("button", { name: "Lihat hasil pilihan" })).toBeNull();
  });

  it("asks for at least two options, a valid stock and a closing time before sending", async () => {
    const api = fakeApi();
    draw(api);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Menu makan malam Awarding Night" } });
    fireEvent.click(screen.getByRole("radio", { name: /Pilih satu/ }));
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(screen.getByText("Tambahkan minimal 2 pilihan.")).toBeTruthy();
    expect(api.announce).not.toHaveBeenCalled();
    // A stock that is not a number stays in the sheet with its error.
    fireEvent.click(screen.getByRole("button", { name: "Tambah pilihan" }));
    await settle();
    const sheet = screen.getByRole("dialog", { name: "Pilihan baru" });
    fireEvent.change(within(sheet).getByLabelText("Nama pilihan"), { target: { value: "Yoga di taman" } });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Terbatas" }));
    fireEvent.change(within(sheet).getByLabelText("Jumlah tempat"), { target: { value: "lima" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan pilihan" }));
    expect(within(sheet).getByText("Tulis jumlah tempat, misalnya 15.")).toBeTruthy();
    fireEvent.change(within(sheet).getByLabelText("Jumlah tempat"), { target: { value: "15" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan pilihan" }));
    await settle();
    await addOption("Spa refleksi", "", 8);
    expect(screen.getByRole("heading", { name: "Pilihan · 2" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Yoga di taman · stok 15/ })).toBeTruthy();
    // A closing time that is not a time.
    fireEvent.change(screen.getByLabelText("Jam"), { target: { value: "jam enam" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(screen.getByText("Tulis jam seperti 15.00.")).toBeTruthy();
    expect(api.announce).not.toHaveBeenCalled();
  });

  it("sends the choice with the announcement, then offers Lihat hasil pilihan", async () => {
    const api = fakeApi();
    draw(api);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Menu makan malam Awarding Night" } });
    fireEvent.click(screen.getByRole("radio", { name: /Pilih satu/ }));
    await addOption("Ayam bakar madu");
    await addOption("Sapi lada hitam", "Nasi, kentang panggang", 30);
    // The default closing time: tomorrow at 18.00 WIB.
    expect(screen.getByRole("button", { name: "Hari Rab, 6 Jan" })).toBeTruthy();
    expect((screen.getByLabelText("Jam") as HTMLInputElement).value).toBe("18.00");
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Kirim" }));
    const result = await screen.findByRole("dialog", { name: "Pengumuman terkirim" });
    expect(api.announce).toHaveBeenCalledWith({
      title: "Menu makan malam Awarding Night", body: "", audience: { type: "semua" }, pinnedUntil: null,
      choice: {
        mode: "satu", maxPicks: 1, closesAt: "2027-01-06T11:00:00.000Z",
        options: [{ label: "Ayam bakar madu", detail: "", stock: null }, { label: "Sapi lada hitam", detail: "Nasi, kentang panggang", stock: 30 }],
      },
    });
    fireEvent.click(within(result).getByRole("button", { name: "Lihat hasil pilihan" }));
    expect(api.navigate).toHaveBeenCalledWith(mainWamPath.choicesManage);
  });

  it("Pilih beberapa sends the maximum chosen with the stepper", async () => {
    const api = fakeApi();
    draw(api);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Wellness pagi Kamis" } });
    fireEvent.click(screen.getByRole("radio", { name: /Pilih beberapa/ }));
    await addOption("Yoga di taman", "", 15);
    await addOption("Jalan pagi", "", 20);
    await addOption("Sound healing", "", 10);
    fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(screen.getByText("Paling banyak 3")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Tambah" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Kirim" }));
    await screen.findByRole("dialog", { name: "Pengumuman terkirim" });
    expect(api.announce).toHaveBeenCalledWith(expect.objectContaining({ choice: expect.objectContaining({ mode: "beberapa", maxPicks: 3 }) }));
  });
});
