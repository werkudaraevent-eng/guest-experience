import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderIn } from "@/components/hr/test-lang";
import { sampleVisits } from "@/lib/hosting/visit";
import { TvSheet } from "./VisitSheets";

vi.mock("@/lib/hosting/photo-fit", () => ({
  fitPhoto: async () => ({ src: "data:image/jpeg;base64,AAAA", blob: new Blob(["fitted"], { type: "image/jpeg" }), x: 50, y: 30, width: 1800, height: 1200, soft: false }),
}));
afterEach(cleanup);

/** A server that answers each photo with an address of its own. */
const sheet = () => {
  let count = 0;
  const upload = vi.fn(async () => ({ src: `/api/tv/foto-tamu/v/${++count}.webp`, soft: false }));
  const onDiscard = vi.fn(), onSave = vi.fn(), onClose = vi.fn();
  renderIn("id", <TvSheet visit={sampleVisits()[0]} upload={upload} onDiscard={onDiscard} onSave={onSave} onClose={onClose} />);
  const dialog = within(screen.getByRole("dialog", { name: "Layar TV" }));
  // The card styles and their photos are on the thanks only (12 Dec 2026).
  fireEvent.click(within(dialog.getByRole("group", { name: "Layar" })).getByRole("button", { name: "Terima kasih" }));
  fireEvent.click(dialog.getByRole("button", { name: "Casual" }));
  const add = async () => {
    const before = upload.mock.calls.length;
    fireEvent.change(dialog.getByLabelText("Pilih foto kartu"), { target: { files: [new File(["x"], "foto.jpg", { type: "image/jpeg" })] } });
    await waitFor(() => expect(upload.mock.calls.length).toBe(before + 1));
    await waitFor(() => expect((dialog.getByLabelText("Pilih foto kartu") as HTMLInputElement).disabled).toBe(false));
  };
  return { dialog, add, upload, onDiscard, onSave, onClose };
};

it("gives back the photos it kept on the server when the sheet is closed without saving", async () => {
  const { dialog, add, onDiscard, onSave, onClose } = sheet();
  await add();
  fireEvent.click(dialog.getByRole("button", { name: "Batal" }));
  expect(onDiscard).toHaveBeenCalledWith(["/api/tv/foto-tamu/v/1.webp"]);
  expect(onClose).toHaveBeenCalled();
  expect(onSave).not.toHaveBeenCalled();
});

it("keeps the photo the screen is saved with, and gives back one that was replaced along the way", async () => {
  const { dialog, add, upload, onDiscard, onSave } = sheet();
  await add();
  // Ganti: a second photo takes the first one's place.
  fireEvent.click(dialog.getByRole("button", { name: "Ganti" }));
  await add();
  expect(upload).toHaveBeenCalledTimes(2);
  fireEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ photos: [expect.objectContaining({ src: "/api/tv/foto-tamu/v/2.webp" })] }));
  expect(onDiscard).toHaveBeenCalledWith(["/api/tv/foto-tamu/v/1.webp"]);
});

it("asks for nothing to be removed when every photo is kept", async () => {
  const { dialog, add, onDiscard, onSave } = sheet();
  await add();
  fireEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalled();
  expect(onDiscard).not.toHaveBeenCalled();
});

it("turns the thank-you card on and off with one switch row that says its state", () => {
  const onSave = vi.fn();
  renderIn("id", <TvSheet visit={sampleVisits()[0]} onSave={onSave} onClose={() => {}} />);
  const dialog = within(screen.getByRole("dialog", { name: "Layar TV" }));
  fireEvent.click(dialog.getByRole("button", { name: "Terima kasih" }));
  const toggle = dialog.getByRole("switch", { name: "Tampilkan kartu terima kasih" });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(toggle.getAttribute("aria-describedby") && document.getElementById(toggle.getAttribute("aria-describedby")!)?.textContent).toBe("Tampil 1 jam setelah kunjungan selesai.");
  expect(dialog.getByRole("group", { name: "Lama tampil" })).toBeTruthy();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(toggle.textContent).toContain("Tidak tampil");
  expect(dialog.queryByRole("group", { name: "Lama tampil" })).toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ thanksOn: false }));
});

it("lets the name and the company on the TV be typed for every design, with the automatic ones as hints", () => {
  const onSave = vi.fn();
  renderIn("id", <TvSheet visit={sampleVisits()[0]} onSave={onSave} onClose={() => {}} />);
  const dialog = within(screen.getByRole("dialog", { name: "Layar TV" }));
  const name = dialog.getByLabelText("Nama di layar") as HTMLInputElement;
  const company = dialog.getByLabelText("Perusahaan (di bawah nama)") as HTMLInputElement;
  expect(name.placeholder).toBe("Bapak Andi Contoh, Ibu Sari Contoh dan 1 lainnya");
  expect(company.placeholder).toBe("PT Maju Bersama");
  fireEvent.change(name, { target: { value: "Bapak Andi Contoh" } });
  fireEvent.change(company, { target: { value: "PT Maju Bersama Tbk" } });
  // The welcome is always the Werkudara sign (12 Dec 2026): no card styles, and the background is Werkudara or Foto (Polos is gone).
  for (const word of ["Klasik", "Casual", "Corporate", "Polos"]) expect(dialog.queryByRole("button", { name: word })).toBeNull();
  const latar = () => within(dialog.getByRole("group", { name: "Desain" }));
  expect(latar().getAllByRole("button").map(button => button.textContent)).toEqual(["Werkudara", "Foto"]);
  for (const design of ["Foto", "Werkudara"]) {
    fireEvent.click(latar().getByRole("button", { name: design }));
    const card = dialog.getByRole("img", { name: "Tampilan TV: Sambutan untuk Bapak Andi Contoh" });
    // the name, then the company; no hours and no place on the welcome
    expect(card.textContent).toContain("Bapak Andi Contoh");
    expect(card.textContent).toContain("PT Maju Bersama Tbk");
    expect(card.textContent!.indexOf("Bapak Andi Contoh")).toBeLessThan(card.textContent!.indexOf("PT Maju Bersama Tbk"));
    expect(card.textContent).not.toMatch(/WIB|10\.00|Kantor Werkudara/);
    if (design === "Foto") expect(dialog.getByText("Belum ada foto: latarnya gelap. Unggah foto apa saja; yang mendatar paling pas, di bawah 5 MB.")).toBeTruthy();
  }
  // The thanks has the card styles; Klasik keeps the Werkudara backgrounds and no company line, a signage card shows the company and is editable there; the date stays.
  fireEvent.click(within(dialog.getByRole("group", { name: "Layar" })).getByRole("button", { name: "Terima kasih" }));
  for (const theme of ["Klasik", "Casual", "Corporate"]) {
    fireEvent.click(within(dialog.getByRole("group", { name: "Kartu" })).getByRole("button", { name: theme }));
    const card = dialog.getByRole("img", { name: "Tampilan TV: Terima kasih untuk Bapak Andi Contoh" });
    expect(card.textContent).toContain("Bapak Andi Contoh");
    expect(card.textContent).toContain("10 Desember 2026");
    if (theme === "Klasik") {
      expect(dialog.queryByLabelText("Perusahaan (di bawah nama)")).toBeNull();
      expect(latar().getAllByRole("button").map(button => button.textContent)).toEqual(["Werkudara", "Foto"]);
    } else {
      expect(dialog.getByLabelText("Perusahaan (di bawah nama)")).toBeTruthy();
      expect(card.textContent).toContain("PT Maju Bersama Tbk");
      expect(dialog.queryByRole("group", { name: "Desain" })).toBeNull();
    }
  }
  fireEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Bapak Andi Contoh", note: "PT Maju Bersama Tbk", theme: "corporate" }));
});

it("opens with the name, the company and the thanks already filled as the screen shows them, and saves nothing when they are left so", () => {
  const onSave = vi.fn();
  const visit = sampleVisits()[0];
  renderIn("id", <TvSheet visit={visit} onSave={onSave} onClose={() => undefined} />);
  const name = screen.getByLabelText("Nama di layar") as HTMLTextAreaElement;
  const company = screen.getByLabelText("Perusahaan (di bawah nama)") as HTMLTextAreaElement;
  expect(name.value).toBe("Bapak Andi Contoh, Ibu Sari Contoh dan 1 lainnya");
  expect(company.value).toBe("PT Maju Bersama");
  // Emptied and left: it goes back to the automatic name.
  fireEvent.change(name, { target: { value: "" } });
  fireEvent.blur(name);
  expect(name.value).toBe("Bapak Andi Contoh, Ibu Sari Contoh dan 1 lainnya");
  fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: undefined, note: undefined, thanks: undefined }));
});
