import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { kelompokGroupId, kelompokPersonId, sampleKelompok, sampleKelompokPeople, sampleKelompokVariant } from "@/lib/main-wam/admin/sample-kelompok";
import type { MwGroup } from "@/lib/main-wam/types";
import { localApi } from "./api";
import { KelompokAdmin } from "./KelompokAdmin";

/*
 * Admin WAM 2026 -> Kelompok: 6 kelompok x 10 orang (toleransi 9 sampai 11).
 */

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(cleanup);

const G = kelompokGroupId;
const P = kelompokPersonId;
const draw = (props: Partial<Parameters<typeof KelompokAdmin>[0]> & { groups?: MwGroup[]; fail?: string } = {}) => {
  const groups = props.groups ?? sampleKelompok();
  return render(<KelompokAdmin initial={{ groups, people: sampleKelompokPeople, migrated: true }} crumbs={[]} api={localApi(groups, { fail: props.fail })} {...props} />);
};
const row = (number: number) => screen.getByLabelText(`Nama Kelompok ${number}`).closest("tr")!;
const sizeOf = (number: number) => row(number).querySelector("td[data-label='Anggota'] strong")!.textContent;
const openMembers = (label: string) => fireEvent.click(screen.getByRole("button", { name: `Lihat anggota ${label}` }));

describe("the list of kelompok", () => {
  it("shows the 6 kelompok with name, size, koordinator and the people without one", () => {
    draw();
    expect(screen.getAllByRole("row")).toHaveLength(7);
    expect((screen.getByLabelText("Nama Kelompok 1") as HTMLInputElement).value).toBe("Paralayang");
    expect((screen.getByLabelText("Nama Kelompok 6") as HTMLInputElement).value).toBe("Coban Rondo");
    expect([1, 2, 3, 4, 5, 6].map(sizeOf)).toEqual(["10", "10", "10", "10", "10", "10"]);
    expect(screen.getAllByText("Belum ada koordinator")).toHaveLength(6);
    const stats = screen.getByRole("list", { name: "Ringkasan kelompok" });
    expect(stats.textContent).toContain("60 orang punya kelompok");
    expect(stats.textContent).toContain("4 belum punya kelompok");
    expect(stats.textContent).toContain("0 di luar 9 sampai 11 orang");
    expect(within(screen.getByRole("list", { name: "Peserta tanpa kelompok" })).getAllByRole("listitem")).toHaveLength(4);
  });

  it("names the koordinator and marks a kelompok outside 9 to 11 with a warning that does not block", () => {
    draw({ groups: sampleKelompokVariant("koordinator") });
    expect(row(1).textContent).toContain("Bagas Contoh");
    expect(row(5).textContent).toContain("Belum ada koordinator");
    cleanup();
    draw({ groups: sampleKelompokVariant("ukuran") });
    expect(row(2).textContent).toContain("Di bawah 9");
    expect(row(5).textContent).toContain("Di atas 11");
    expect(screen.getByText(/Kelompok 2 · Jodipan 8 orang, Kelompok 5 · Cangar 12 orang/).textContent).toContain("peringatan saja, tetap bisa disimpan");
  });

  it("says plainly when the list waits for the system update, and when there are no kelompok yet", () => {
    draw({ initial: { groups: [], people: sampleKelompokPeople, migrated: false } });
    expect(screen.getByText("Kelompok menunggu pembaruan sistem, jadi isinya belum bisa disimpan. Hubungi tim CoE.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Tempel kelompok" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    draw({ groups: [] });
    expect(screen.getByRole("heading", { level: 2, name: "Belum ada kelompok" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Tempel kelompok" })).toHaveLength(2);
  });

  it("shows a block where the rows will be while the list is read again", () => {
    draw({ previewRefreshing: true });
    expect(screen.getByRole("status", { busy: true }).textContent).toContain("Memuat kelompok");
    expect(screen.queryByLabelText("Nama Kelompok 1")).toBeNull();
  });
});

describe("renaming", () => {
  it("offers Simpan and Batal only after a change, and Batal puts the name back", () => {
    draw();
    expect(screen.queryByRole("button", { name: "Simpan" })).toBeNull();
    const input = screen.getByLabelText("Nama Kelompok 4") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Arjuno" } });
    expect(screen.getByRole("button", { name: "Simpan" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(input.value).toBe("Kayutangan");
    expect(screen.queryByRole("button", { name: "Simpan" })).toBeNull();
  });

  it("saves the name, says so in a short message, and keeps the number", async () => {
    draw();
    fireEvent.change(screen.getByLabelText("Nama Kelompok 4"), { target: { value: "  Arjuno " } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Kelompok 4 sekarang bernama Arjuno.")).toBeTruthy();
    expect((screen.getByLabelText("Nama Kelompok 4") as HTMLInputElement).value).toBe("Arjuno");
    expect(screen.queryByRole("button", { name: "Simpan" })).toBeNull();
  });

  it("saves with Enter and cancels with Escape", async () => {
    draw();
    const input = screen.getByLabelText("Nama Kelompok 2");
    fireEvent.change(input, { target: { value: "Arjuno" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect((input as HTMLInputElement).value).toBe("Jodipan");
    fireEvent.change(input, { target: { value: "Arjuno" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByText("Kelompok 2 sekarang bernama Arjuno.")).toBeTruthy();
  });

  it("refuses a name another kelompok has (any case), an empty name and one over 40 characters, in words, before asking the server", () => {
    draw();
    const input = screen.getByLabelText("Nama Kelompok 4");
    fireEvent.change(input, { target: { value: "tugu" } });
    expect(screen.getByRole("alert").textContent).toBe("Nama ini sudah dipakai Kelompok 3 · Tugu. Pakai nama lain.");
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "x".repeat(41) } });
    expect(screen.getByRole("alert").textContent).toMatch(/40/);
    fireEvent.change(input, { target: { value: "  " } });
    expect(screen.getByRole("alert").textContent).toMatch(/Tulis nama|kosong/i);
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows a refusal from the server and keeps what was typed", async () => {
    draw({ fail: "Server belum dapat menyimpan. Coba lagi." });
    fireEvent.change(screen.getByLabelText("Nama Kelompok 4"), { target: { value: "Arjuno" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findAllByText("Server belum dapat menyimpan. Coba lagi.")).length).toBeGreaterThan(0);
    expect((screen.getByLabelText("Nama Kelompok 4") as HTMLInputElement).value).toBe("Arjuno");
    expect(screen.getByRole("button", { name: "Simpan" })).toBeTruthy();
  });
});

describe("the people of a kelompok", () => {
  it("lists them with their department and makes one the koordinator", async () => {
    draw();
    openMembers("Kelompok 2 · Jodipan");
    const sheet = await screen.findByRole("dialog", { name: "Kelompok 2 · Jodipan" });
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(10);
    expect(sheet.textContent).toContain("Nadia Contoh");
    expect(sheet.textContent).toContain("Belum ada koordinator");
    fireEvent.click(within(sheet).getByRole("button", { name: "Jadikan Oka Contoh koordinator" }));
    expect(await screen.findByText("Oka Contoh jadi koordinator Kelompok 2 · Jodipan.")).toBeTruthy();
    expect(row(2).textContent).toContain("Oka Contoh");
    expect(within(sheet).getAllByRole("listitem")[0].textContent).toContain("Koordinator");
    fireEvent.click(within(sheet).getByRole("button", { name: "Kosongkan koordinator Oka Contoh" }));
    expect(await screen.findByText("Kelompok 2 · Jodipan belum punya koordinator.")).toBeTruthy();
    expect(row(2).textContent).toContain("Belum ada koordinator");
  });
});

describe("moving one person", () => {
  async function openMove(from: string, who: string) {
    openMembers(from);
    const members = await screen.findByRole("dialog", { name: from });
    fireEvent.click(within(members).getByRole("button", { name: `Pindahkan ${who}` }));
    return screen.findByRole("dialog", { name: `Pindahkan ${who}` });
  }
  const chooseTarget = (sheet: HTMLElement, groupNumber: number) => fireEvent.change(within(sheet).getByLabelText("Pindah ke"), { target: { value: G(groupNumber) } });

  it("shows the size of both kelompok before and after, says what it does, and moves", async () => {
    draw();
    const sheet = await openMove("Kelompok 2 · Jodipan", "Oka Contoh");
    expect(sheet.textContent).toContain("Sekarang di Kelompok 2 · Jodipan");
    expect((within(sheet).getByRole("button", { name: "Pindahkan" }) as HTMLButtonElement).disabled).toBe(true);
    chooseTarget(sheet, 5);
    expect(sheet.textContent).toContain("10 → 9 orang");
    expect(sheet.textContent).toContain("10 → 11 orang");
    expect(sheet.textContent).toContain("Oka Contoh dari Kelompok 2 · Jodipan ke Kelompok 5 · Cangar");
    expect(within(sheet).queryByText(/Tetap boleh disimpan/)).toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "Pindahkan" }));
    expect(await screen.findByText("Oka Contoh dari Kelompok 2 · Jodipan ke Kelompok 5 · Cangar.")).toBeTruthy();
    expect(sizeOf(2)).toBe("9");
    expect(sizeOf(5)).toBe("11");
    expect(screen.queryByRole("dialog", { name: "Pindahkan Oka Contoh" })).toBeNull();
  });

  it("warns when a kelompok ends outside 9 to 11 but still lets it save", async () => {
    draw({ groups: sampleKelompokVariant("ukuran") });
    const sheet = await openMove("Kelompok 3 · Tugu", "Utari Contoh");
    chooseTarget(sheet, 5);
    expect(sheet.textContent).toContain("Kelompok 5 · Cangar jadi 13 orang, di atas 11. Tetap boleh disimpan.");
    const button = within(sheet).getByRole("button", { name: "Pindahkan" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() => expect(sizeOf(5)).toBe("13"));
    expect(screen.getByRole("list", { name: "Ringkasan kelompok" }).textContent).toContain("2 di luar 9 sampai 11 orang");
  });

  it("says which koordinator leaves and that the kelompok has none afterwards", async () => {
    draw({ groups: sampleKelompokVariant("koordinator") });
    const sheet = await openMove("Kelompok 1 · Paralayang", "Bagas Contoh");
    chooseTarget(sheet, 2);
    expect(sheet.textContent).toContain("Bagas Contoh koordinator Kelompok 1 · Paralayang. Setelah pindah, kelompok itu belum punya koordinator.");
    fireEvent.click(within(sheet).getByRole("button", { name: "Pindahkan" }));
    await waitFor(() => expect(sizeOf(1)).toBe("9"));
    expect(row(1).textContent).toContain("Belum ada koordinator");
    expect(row(2).textContent).toContain("Laras Contoh");
    expect(row(2).textContent).not.toContain("Bagas Contoh");
  });

  it("swaps with one member of the other kelompok so both sizes stay", async () => {
    draw();
    const sheet = await openMove("Kelompok 2 · Jodipan", "Oka Contoh");
    chooseTarget(sheet, 5);
    fireEvent.click(within(sheet).getByRole("switch", { name: /Tukar dengan satu anggota/ }));
    expect((within(sheet).getByRole("button", { name: "Tukar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(sheet).getByLabelText(/Tukar dengan \(anggota Kelompok 5 · Cangar\)/), { target: { value: P(40) } });
    expect(sheet.textContent).toContain("10 → 10 orang");
    expect(sheet.textContent).toContain("Oka Contoh dari Kelompok 2 · Jodipan ke Kelompok 5 · Cangar dan Olive Contoh dari Kelompok 5 · Cangar ke Kelompok 2 · Jodipan");
    fireEvent.click(within(sheet).getByRole("button", { name: "Tukar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pindahkan Oka Contoh" })).toBeNull());
    expect([sizeOf(2), sizeOf(5)]).toEqual(["10", "10"]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari peserta" }), { target: { value: "Olive" } });
    expect(within(screen.getByRole("list", { name: "Hasil pencarian" })).getByText("Kelompok 2 · Jodipan")).toBeTruthy();
  });

  it("keeps the sheet open and shows the refusal when the server says no", async () => {
    draw({ fail: "Server belum dapat menyimpan. Coba lagi." });
    const sheet = await openMove("Kelompok 2 · Jodipan", "Oka Contoh");
    chooseTarget(sheet, 5);
    fireEvent.click(within(sheet).getByRole("button", { name: "Pindahkan" }));
    await waitFor(() => expect(sheet.textContent).toContain("Server belum dapat menyimpan. Coba lagi."));
    expect(screen.getByRole("dialog", { name: "Pindahkan Oka Contoh" })).toBeTruthy();
    expect(sizeOf(2)).toBe("10");
  });
});

describe("people without a kelompok, search and several at once", () => {
  it("puts someone with no kelompok into one, and tells the size they make", async () => {
    draw();
    fireEvent.change(screen.getByLabelText("Kelompok untuk Ulin Contoh"), { target: { value: G(1) } });
    expect(screen.getByText("Jadi 11 orang.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Masukkan Wahyu Contoh ke kelompok" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Masukkan Ulin Contoh ke kelompok" }));
    expect(await screen.findByText("Ulin Contoh masuk ke Kelompok 1 · Paralayang.")).toBeTruthy();
    expect(sizeOf(1)).toBe("11");
    expect(within(screen.getByRole("list", { name: "Peserta tanpa kelompok" })).getAllByRole("listitem")).toHaveLength(3);
  });

  it("says when everyone has a kelompok", () => {
    const groups = sampleKelompok();
    draw({ groups, initial: { groups, people: sampleKelompokPeople.slice(0, 60), migrated: true } });
    expect(screen.getByText("Semua peserta aktif sudah punya kelompok.")).toBeTruthy();
  });

  it("finds a person across kelompok and shows theirs, or says nobody matches", () => {
    draw();
    const search = screen.getByRole("searchbox", { name: "Cari peserta" });
    fireEvent.change(search, { target: { value: "juwita" } });
    expect(within(screen.getByRole("list", { name: "Hasil pencarian" })).getByText("Kelompok 6 · Coban Rondo")).toBeTruthy();
    fireEvent.change(search, { target: { value: "ulin" } });
    expect(within(screen.getByRole("list", { name: "Hasil pencarian" })).getByText("Belum punya kelompok")).toBeTruthy();
    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(screen.getByText("Tidak ada peserta yang cocok dengan pencarian itu.")).toBeTruthy();
  });

  it("moves several people to one kelompok from the bar at the bottom", async () => {
    draw();
    expect(screen.queryByRole("region", { name: "Orang yang dipilih" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Pilih Vita Contoh" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Pilih Wahyu Contoh" }));
    const bar = screen.getByRole("region", { name: "Orang yang dipilih" });
    expect(bar.textContent).toContain("2 orang dipilih");
    fireEvent.click(within(bar).getByRole("button", { name: "Pindahkan ke kelompok" }));
    const sheet = await screen.findByRole("dialog", { name: "Pindahkan 2 orang" });
    expect(sheet.textContent).toContain("Vita Contoh, Wahyu Contoh");
    expect(within(sheet).queryByRole("switch")).toBeNull();
    fireEvent.change(within(sheet).getByLabelText("Pindah ke"), { target: { value: G(2) } });
    expect(sheet.textContent).toContain("10 → 12 orang");
    expect(sheet.textContent).toContain("2 orang ke Kelompok 2 · Jodipan");
    fireEvent.click(within(sheet).getByRole("button", { name: "Pindahkan 2 orang" }));
    expect(await screen.findByText("2 orang ke Kelompok 2 · Jodipan.")).toBeTruthy();
    expect(sizeOf(2)).toBe("12");
    expect(screen.queryByRole("region", { name: "Orang yang dipilih" })).toBeNull();
  });
});

describe("pasting a sheet", () => {
  const paste = async (text: string) => {
    fireEvent.click(screen.getByRole("button", { name: "Tempel kelompok" }));
    const sheet = await screen.findByRole("dialog", { name: "Tempel kelompok" });
    fireEvent.change(within(sheet).getByLabelText("Tempel dari Excel"), { target: { value: text } });
    return sheet;
  };

  it("checks every row, shows the size each kelompok will have, and saves", async () => {
    draw();
    const sheet = await paste("Kelompok\tNama kelompok\tNama karyawan\tKoordinator\n7\tPanderman\tUlin Contoh\t\n7\tPanderman\tVita Contoh\tya");
    await waitFor(() => expect(sheet.textContent).toContain("2 baris siap disimpan."));
    expect(sheet.textContent).toContain("Kelompok 7 · Panderman (baru)");
    expect(sheet.textContent).toContain("0 → 2 orang");
    expect(sheet.textContent).toContain("Kelompok 7 · Panderman jadi 2 orang, di bawah 9. Tetap boleh disimpan.");
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan 2 orang" }));
    expect(await screen.findByText("1 kelompok tersimpan dari tempelan.")).toBeTruthy();
    expect((screen.getByLabelText("Nama Kelompok 7") as HTMLInputElement).value).toBe("Panderman");
    expect(row(7).textContent).toContain("Vita Contoh");
  });

  it("says who moves from another kelompok", async () => {
    draw();
    const sheet = await paste("7\tPanderman\tOka Contoh");
    await waitFor(() => expect(sheet.textContent).toContain("1 baris siap disimpan."));
    expect(sheet.textContent).toContain("Pindah dari Kelompok 2 · Jodipan");
    expect(sheet.textContent).toContain("1 orang pindah dari kelompok lain.");
    expect(sheet.textContent).toContain("10 → 9 orang");
  });

  it("refuses a row whose name another kelompok has, and does not let it save", async () => {
    draw();
    const sheet = await paste("7\tparalayang\tUlin Contoh");
    await waitFor(() => expect(sheet.textContent).toContain("perlu diperbaiki"));
    expect(sheet.textContent).toContain('Nama "paralayang" juga dipakai Kelompok 1.');
    expect((within(sheet).getByRole("button", { name: /^Simpan/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
