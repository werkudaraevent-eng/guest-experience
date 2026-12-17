// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShirtSizePicker } from "./ShirtSizePicker";

afterEach(cleanup);

describe("ShirtSizePicker", () => {
  it("starts with nothing chosen and a save button that says why it waits", () => {
    render(<ShirtSizePicker onSave={async () => undefined} />);
    expect(screen.getAllByRole("radio")).toHaveLength(7);
    expect(screen.getAllByRole("radio").some(radio => (radio as HTMLInputElement).checked)).toBe(false);
    const button = screen.getByRole("button", { name: "Pilih ukuran dulu" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByRole("img", { name: /belum ada ukuran/ })).toBeTruthy();
  });

  it("draws the shirt of the size tapped and saves it once", async () => {
    const onSave = vi.fn(async () => undefined);
    render(<ShirtSizePicker onSave={onSave} />);
    fireEvent.click(screen.getByRole("radio", { name: /^L: panjang 74, lebar 54, lengan 24/ }));
    expect(screen.getByRole("img", { name: "Kaos L: panjang 74, lebar 54, lengan 24 sentimeter" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan ukuran L" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Tersimpan/ })).toBeTruthy());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("L");
    expect(document.getElementById("shirt-status")?.textContent).toContain("Ukuranmu L");
    expect((screen.getByRole("button", { name: /Tersimpan/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens on the saved size and lets it be changed", async () => {
    const onSave = vi.fn(async () => undefined);
    render(<ShirtSizePicker initial="M" onSave={onSave} />);
    expect((screen.getByRole("radio", { name: /^M:/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /^XL:/ }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan ukuran XL" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith("XL"));
  });

  it("says so when saving fails and keeps the choice", async () => {
    render(<ShirtSizePicker onSave={async () => { throw new Error("offline"); }} />);
    fireEvent.click(screen.getByRole("radio", { name: /^S:/ }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan ukuran S" }));
    await waitFor(() => expect(screen.getByText(/Belum tersimpan/)).toBeTruthy());
    expect((screen.getByRole("radio", { name: /^S:/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("button", { name: "Simpan ukuran S" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("finds the size from a shirt that fits and picks it on request", () => {
    render(<ShirtSizePicker onSave={async () => undefined} />);
    fireEvent.change(screen.getByLabelText("Lebar kaosmu (cm)"), { target: { value: "53,5" } });
    expect(screen.getByText(/Paling dekat/).textContent).toContain("L");
    fireEvent.click(screen.getByRole("button", { name: "Pilih L" }));
    expect((screen.getByRole("radio", { name: /^L:/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole("button", { name: "Simpan ukuran L" })).toBeTruthy();
  });

  it("asks for a real number instead of guessing", () => {
    render(<ShirtSizePicker onSave={async () => undefined} />);
    fireEvent.change(screen.getByLabelText("Lebar kaosmu (cm)"), { target: { value: "5" } });
    expect(screen.getByText("Isi angka antara 30 dan 90 cm.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pilih [A-Z]/ })).toBeNull();
  });
});

describe("ShirtSizePicker closed", () => {
  it("shows the chosen size and the note, and lets nothing be changed", () => {
    render(<ShirtSizePicker initial="L" onSave={async () => undefined} lockedNote="Pemilihan ukuran kaos sudah ditutup. Ukuranmu L." />);
    expect(screen.getByRole("status").textContent).toContain("sudah ditutup");
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.every(radio => radio.disabled)).toBe(true);
    expect(radios.find(radio => radio.checked)?.value).toBe("L");
    expect(screen.queryByRole("button", { name: /Simpan|Pilih ukuran dulu/ })).toBeNull();
    expect(screen.queryByText(/Tidak yakin/)).toBeNull();
  });
});
