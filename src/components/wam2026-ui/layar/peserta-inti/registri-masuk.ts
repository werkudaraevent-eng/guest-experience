import { createElement } from "react";
import type { EntriLayar, PropsLayar } from "../tipe";
import { LupaPassword } from "./LupaPassword";
import { Masuk } from "./Masuk";
import { RUTE_MASUK } from "./masuk-alur";
import { MulaiKamera, MulaiNotifikasi } from "./Mulai";
import { PasswordBaru } from "./PasswordBaru";

/* Bagian MASUK (halaman desain 05 Onboarding dan masuk, id 6534). Semua tanpa tab bar. */

const MasukPasswordAwal = (p: PropsLayar) => createElement(Masuk, { ...p, tampil: "password-awal" });
const MasukMemuat = (p: PropsLayar) => createElement(Masuk, { ...p, tampil: "memuat" });
const MasukOffline = (p: PropsLayar) => createElement(Masuk, { ...p, tampil: "offline" });
const MasukTerkunci = (p: PropsLayar) => createElement(Masuk, { ...p, tampil: "terkunci" });
const MasukGalat = (p: PropsLayar) => createElement(Masuk, { ...p, tampil: "galat" });
const LupaTerkirim = (p: PropsLayar) => createElement(LupaPassword, { ...p, tampil: "terkirim" });
const LupaHubungiAdmin = (p: PropsLayar) => createElement(LupaPassword, { ...p, tampil: "hubungi-admin" });
const MulaiIphone = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "iphone" });
const MulaiAndroid = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "android" });
const MulaiIphoneBelum = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true });
const MulaiDitolak = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, ditolak: true });
const MulaiChromeIphone = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "iphone", peramban: "chrome" });
const MulaiSamsung = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "android", peramban: "samsung" });
const MulaiChromeLaptop = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "laptop", peramban: "chrome" });
const MulaiEdge = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "laptop", peramban: "edge" });
const MulaiSafariMac = (p: PropsLayar) => createElement(MulaiNotifikasi, { ...p, iphone: true, panduan: "laptop", peramban: "safari-mac" });

const peserta: EntriLayar["peran"] = ["peserta"];

export const LAYAR_MASUK: EntriLayar[] = [
  { pola: RUTE_MASUK.masuk, judul: "Masuk · kosong", peran: peserta, tab: null, komponen: Masuk, frame: "6536" },
  { pola: RUTE_MASUK.passwordAwal, judul: "Masuk · password awal (setelah admin mereset)", peran: peserta, tab: null, komponen: MasukPasswordAwal, frame: "87401" },
  { pola: RUTE_MASUK.memuat, judul: "Masuk · memuat", peran: peserta, tab: null, komponen: MasukMemuat, frame: "6640" },
  { pola: RUTE_MASUK.offline, judul: "Masuk · tanpa internet", peran: peserta, tab: null, komponen: MasukOffline, frame: "6614" },
  { pola: RUTE_MASUK.terkunci, judul: "Masuk · terlalu banyak percobaan", peran: peserta, tab: null, komponen: MasukTerkunci, frame: "6588" },
  { pola: RUTE_MASUK.galat, judul: "Masuk · galat", peran: peserta, tab: null, komponen: MasukGalat, frame: "6562" },
  { pola: RUTE_MASUK.lupaTerkirim, judul: "Lupa password · terkirim", peran: peserta, tab: null, komponen: LupaTerkirim, frame: "87522" },
  { pola: RUTE_MASUK.lupaHubungiAdmin, judul: "Lupa password · hubungi admin WAM", peran: peserta, tab: null, komponen: LupaHubungiAdmin, frame: "87550" },
  { pola: RUTE_MASUK.lupa, judul: "Lupa password · kosong, terisi, mengirim, galat isian", peran: peserta, tab: null, komponen: LupaPassword, frame: "87428, 87449, 87470, 87492" },
  { pola: RUTE_MASUK.passwordBaru, judul: "Buat password baru · kosong, belum sesuai, siap", peran: peserta, tab: null, komponen: PasswordBaru, frame: "87559, 87582, 87609" },
  { pola: RUTE_MASUK.mulaiNotifikasi, judul: "Mulai · izin notifikasi (Android)", peran: peserta, tab: null, komponen: MulaiNotifikasi, frame: "6777" },
  { pola: RUTE_MASUK.mulaiIphone, judul: "Mulai · cara pasang (iPhone)", peran: peserta, tab: null, komponen: MulaiIphone, frame: "6847" },
  { pola: RUTE_MASUK.mulaiAndroid, judul: "Mulai · cara pasang (Android)", peran: peserta, tab: null, komponen: MulaiAndroid, frame: "6965" },
  { pola: RUTE_MASUK.mulaiIphoneBelum, judul: "Mulai · iPhone belum dipasang", peran: peserta, tab: null, komponen: MulaiIphoneBelum, frame: "41899" },
  { pola: RUTE_MASUK.mulaiDitolak, judul: "Mulai · izin ditolak", peran: peserta, tab: null, komponen: MulaiDitolak, frame: "41933" },
  { pola: RUTE_MASUK.mulaiChromeIphone, judul: "Mulai · cara pasang (Chrome di iPhone)", peran: peserta, tab: null, komponen: MulaiChromeIphone, frame: "41968" },
  { pola: RUTE_MASUK.mulaiSamsung, judul: "Mulai · cara pasang (Samsung Internet)", peran: peserta, tab: null, komponen: MulaiSamsung, frame: "42044" },
  { pola: RUTE_MASUK.mulaiChromeLaptop, judul: "Mulai · cara pasang (Chrome di laptop)", peran: peserta, tab: null, komponen: MulaiChromeLaptop, frame: "42114" },
  { pola: RUTE_MASUK.mulaiEdge, judul: "Mulai · cara pasang (Edge)", peran: peserta, tab: null, komponen: MulaiEdge, frame: "42186" },
  { pola: RUTE_MASUK.mulaiSafariMac, judul: "Mulai · cara pasang (Safari di Mac)", peran: peserta, tab: null, komponen: MulaiSafariMac, frame: "42258" },
  { pola: RUTE_MASUK.mulaiKamera, judul: "Mulai · izin kamera", peran: peserta, tab: null, komponen: MulaiKamera, frame: "6812" },
];
