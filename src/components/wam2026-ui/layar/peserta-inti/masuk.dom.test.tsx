import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/masuk",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { PenyediaDemo } from "../../shell/Demo";
import { Tema } from "../../theme/Tema";
import { PenyediaToast } from "../../ui/Toast";
import { app } from "../rute";
import { RUTE_MASUK, identitasSah } from "./masuk-alur";
import { LAYAR_MASUK } from "./registri-masuk";
import { LupaPassword } from "./LupaPassword";
import { Masuk } from "./Masuk";
import { MulaiNotifikasi } from "./Mulai";
import { PasswordBaru } from "./PasswordBaru";

function bungkus(isi: ReactNode) {
  return render(<Tema><PenyediaDemo><PenyediaToast>{isi}</PenyediaToast></PenyediaDemo></Tema>);
}
const tombol = (nama: string) => screen.getByRole("button", { name: nama }) as HTMLButtonElement;

afterEach(() => {
  cleanup();
  push.mockClear();
  vi.useRealTimers();
});

describe("registri bagian masuk", () => {
  it("semua 19 frame tugas terdaftar, tanpa tab bar, dan setiap layar dirender tanpa galat", () => {
    const frame = LAYAR_MASUK.flatMap((e) => e.frame.split(",").map((f) => f.trim()));
    for (const f of ["6536", "87401", "6640", "6614", "6588", "6562", "6847", "6965", "6812", "6777", "87428", "87449", "87470", "87492", "87522", "87550", "87559", "87582", "87609"]) {
      expect(frame).toContain(f);
    }
    for (const e of LAYAR_MASUK) {
      expect(e.tab).toBeNull();
      const { unmount } = bungkus(<e.komponen param={{}} />);
      unmount();
    }
  });
});

describe("Masuk", () => {
  it("kosong: tombol Masuk nonaktif, Lupa password menuju sub-rute", () => {
    bungkus(<Masuk param={{}} />);
    expect(screen.getByText("Selamat datang di")).toBeTruthy();
    expect(tombol("Masuk").disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Lupa password" }).getAttribute("href")).toBe(app(RUTE_MASUK.lupa));
  });

  it("isi akun demo lalu Masuk: memuat, lalu lanjut ke alur Mulai", () => {
    vi.useFakeTimers();
    bungkus(<Masuk param={{}} />);
    fireEvent.change(screen.getByLabelText("Email atau nama panggilan"), { target: { value: "rani@werkudara.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "rahasia-123" } });
    fireEvent.click(tombol("Masuk"));
    expect(tombol("Masuk").getAttribute("aria-busy")).toBe("true");
    act(() => { vi.advanceTimersByTime(1300); });
    expect(push).toHaveBeenCalledWith(app(RUTE_MASUK.mulaiNotifikasi));
  });

  it("akun lain memberi galat; lima kali gagal mengunci", () => {
    vi.useFakeTimers();
    bungkus(<Masuk param={{}} />);
    fireEvent.change(screen.getByLabelText("Email atau nama panggilan"), { target: { value: "orang@lain.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "x" } });
    fireEvent.click(tombol("Masuk"));
    act(() => { vi.advanceTimersByTime(1300); });
    expect(screen.getByText("Email atau password salah. Periksa lalu coba lagi.")).toBeTruthy();
    for (let i = 0; i < 4; i++) {
      fireEvent.click(tombol("Masuk"));
      act(() => { vi.advanceTimersByTime(1300); });
    }
    expect(screen.getByText("Terlalu banyak percobaan. Coba lagi pukul 05.00.")).toBeTruthy();
    expect(tombol("Masuk").disabled).toBe(true);
  });

  it("password awal: sesudah masuk wajib buat password baru", () => {
    vi.useFakeTimers();
    bungkus(<Masuk param={{}} tampil="password-awal" />);
    expect((screen.getByLabelText("Email atau nama panggilan") as HTMLInputElement).value).toBe("rani@werkudara.com");
    fireEvent.click(tombol("Masuk"));
    act(() => { vi.advanceTimersByTime(1300); });
    expect(push).toHaveBeenCalledWith(app(RUTE_MASUK.passwordBaru));
  });

  it("keadaan tanpa internet dan terkunci menampilkan banner desain", () => {
    bungkus(<Masuk param={{}} tampil="offline" />);
    expect(screen.getByText("Tidak ada internet. Periksa sambungan lalu coba lagi.")).toBeTruthy();
    expect(tombol("Masuk").disabled).toBe(true);
  });
});

describe("Lupa password", () => {
  it("isian tidak valid memberi galat, isian valid mengirim lalu terkirim", () => {
    vi.useFakeTimers();
    bungkus(<LupaPassword param={{}} />);
    expect(tombol("Minta reset ke admin").disabled).toBe(true);
    const email = screen.getByLabelText("Email kantor atau nama panggilan");
    fireEvent.change(email, { target: { value: "rani@werkudara" } });
    fireEvent.click(tombol("Minta reset ke admin"));
    expect(screen.getByText("Periksa kembali isian formulir.")).toBeTruthy();
    expect(screen.getByText("Isi email kantor atau nama panggilan yang valid.")).toBeTruthy();
    fireEvent.change(email, { target: { value: "rani@werkudara.com" } });
    fireEvent.change(screen.getByLabelText("Catatan untuk admin (opsional)"), { target: { value: "Sudah coba beberapa kali dan lupa password baru" } });
    expect(screen.getByText("47/300 karakter")).toBeTruthy();
    fireEvent.click(tombol("Minta reset ke admin"));
    expect(screen.getByText("Mengirim")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(1300); });
    expect(screen.getByText("Permintaan terkirim ke admin WAM")).toBeTruthy();
  });

  it("hubungi admin WAM", () => {
    bungkus(<LupaPassword param={{}} tampil="hubungi-admin" />);
    expect(screen.getByText("Hubungi admin WAM")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kembali ke halaman masuk" }).getAttribute("href")).toBe(app(RUTE_MASUK.masuk));
  });

  it("bentuk identitas", () => {
    expect(identitasSah("rani@werkudara.com")).toBe(true);
    expect(identitasSah("dewi")).toBe(true);
    expect(identitasSah("rani@werkudara")).toBe(false);
  });
});

describe("Buat password baru", () => {
  it("belum sama memberi galat; aturan terpenuhi dan sama membuka tombol", () => {
    bungkus(<PasswordBaru param={{}} />);
    fireEvent.change(screen.getByLabelText("Password baru"), { target: { value: "ab3de" } });
    fireEvent.change(screen.getByLabelText("Ulangi password baru"), { target: { value: "ab3d" } });
    expect(screen.getByText("Belum sama dengan password baru.")).toBeTruthy();
    expect(screen.getByLabelText("Belum terpenuhi")).toBeTruthy();
    expect(tombol("Simpan dan masuk").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Password baru"), { target: { value: "werkudara26" } });
    fireEvent.change(screen.getByLabelText("Ulangi password baru"), { target: { value: "werkudara26" } });
    expect(tombol("Simpan dan masuk").disabled).toBe(false);
  });
});

describe("Mulai", () => {
  it("iPhone: sheet cara pasang terbuka, tab Android mengganti langkah, tutup lalu buka lagi", () => {
    bungkus(<MulaiNotifikasi param={{}} iphone panduan="iphone" />);
    expect(screen.getByText("Selamat datang, Rani")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Pasang WAM ke layar utama" })).toBeTruthy();
    expect(screen.getByText("Ketuk Tambah ke Layar Utama")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Android" }));
    expect(screen.getByText("Ketuk Instal dan buat pintasan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Lihat caranya" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("semua peramban punya langkah, tanpa teks pengembang", () => {
    bungkus(<MulaiNotifikasi param={{}} iphone panduan="laptop" peramban="edge" />);
    expect(screen.getByText("Cara memasang di Edge")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Safari (Mac)" }));
    expect(screen.getByText("Cara memasang di Safari (Mac)")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Android" }));
    fireEvent.click(screen.getByRole("button", { name: "Samsung Internet" }));
    expect(screen.getByText("Pilih layar utama (Home screen)")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "iPhone & iPad" }));
    fireEvent.click(screen.getByRole("button", { name: "Chrome" }));
    expect(screen.getByText("Buka WAM di Chrome, ketuk Bagikan")).toBeTruthy();
    expect(screen.queryByText(/belum ada di desain/)).toBeNull();
  });

  it("izin ditolak menampilkan peringatan, bukan tips iPhone", () => {
    bungkus(<MulaiNotifikasi param={{}} ditolak />);
    expect(screen.getByText("HP ini menolak notifikasi. Coba lagi, atau periksa izin notifikasi WAM.")).toBeTruthy();
    expect(screen.queryByText("Lihat caranya")).toBeNull();
  });

  it("Izinkan notifikasi lanjut ke izin kamera", () => {
    bungkus(<MulaiNotifikasi param={{}} />);
    expect(screen.queryByText("Lihat caranya")).toBeNull();
    fireEvent.click(tombol("Izinkan"));
    expect(push).toHaveBeenCalledWith(app(RUTE_MASUK.mulaiKamera));
  });
});
