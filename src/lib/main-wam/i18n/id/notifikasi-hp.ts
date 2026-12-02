/*
 * Pengaturan → Notifikasi: "Detail notifikasi" (docs/main-wam/KONTRAK.md §9 #45): what this phone is,
 * the one reason when it cannot take notifications, how to switch them on, and the tests (also with
 * the app closed). Indonesian is the source; en/notifikasi-hp.ts has the same keys.
 */
export const idNotifikasiHp = {
  "peserta.push.iosOld": "Perlu diperbarui",
  "peserta.push.inApp": "Buka di browser",
  "peserta.push.browserOld": "Browser lama",

  "peserta.device.label": "HP ini",
  "peserta.device.other": "Perangkat",
  "peserta.diag.iosOld": "{os} kamu {version}: notifikasi butuh {os} 16.4 atau lebih baru. Perbarui di Pengaturan > Umum > Pembaruan Perangkat Lunak; sampai itu, kabar tetap masuk lewat lonceng di aplikasi.",
  "peserta.diag.iosBrowser": "Kamu membuka WAM di {browser}. Di iOS di bawah 17, hanya Safari yang bisa memasang aplikasi ke Layar Utama. Buka WAM di Safari, lalu pasang dan nyalakan notifikasi dari ikonnya.",
  "peserta.diag.inApp": "Kamu membuka WAM di dalam {browser}. Browser di dalam aplikasi lain tidak bisa menerima notifikasi. Buka lewat menu (⋯ atau Bagikan) > Buka di browser, atau salin alamatnya ke {target}. Sampai itu, kabar tetap masuk lewat lonceng di aplikasi.",
  "peserta.diag.browserOld": "{browser} di HP ini terlalu lama untuk notifikasi. Perbarui browsernya, atau buka WAM di Chrome terbaru. Sampai itu, kabar tetap masuk lewat lonceng di aplikasi.",

  "peserta.notifpanel.enable": "Aktifkan notifikasi",
  "peserta.notifpanel.enableHint": "HP akan bertanya izin: pilih Izinkan. Izin hanya diminta saat kamu mengetuk tombol ini.",
  "peserta.notifpanel.how": "Cara pasang aplikasi dan aktifkan notifikasi",
  "peserta.notifpanel.testGroup": "Tes notifikasi",

  "peserta.closed.start": "Tes dengan aplikasi ditutup",
  "peserta.closed.hint": "Tekan, tutup WAM, lalu kunci layar. Satu notifikasi dikirim sekitar 15 detik kemudian.",
  "peserta.closed.counting": "Tutup aplikasi sekarang dan kunci layar. Notifikasi dikirim dalam {n} detik.",
  "peserta.closed.sending": "Notifikasi sedang dikirim…",
  "peserta.closed.ask": "Sudah muncul?",
  "peserta.closed.yes": "Ya, muncul",
  "peserta.closed.no": "Tidak muncul",
  "peserta.closed.ok": "Bagus: notifikasi sampai walau aplikasi tertutup.",
  "peserta.closed.again": "Coba lagi",
  "peserta.closed.causes": "Kemungkinan penyebabnya",
  "peserta.closed.cause.ios.1": "Mode Fokus atau Jangan Ganggu menyala. Matikan, atau izinkan WAM di Pengaturan > Fokus.",
  "peserta.closed.cause.ios.2": "Izin dicabut: Pengaturan > Pemberitahuan > WAM > Izinkan Pemberitahuan.",
  "peserta.closed.cause.ios.3": "WAM tidak dibuka dari ikonnya di Layar Utama. Di iPhone, notifikasi hanya masuk ke aplikasi yang dipasang.",
  "peserta.closed.cause.ios.4": "Mode Daya Rendah menunda pemberitahuan. Matikan lalu coba lagi.",
  "peserta.closed.cause.android.1": "Penghemat baterai membatasi Chrome atau WAM. Pengaturan > Aplikasi > Chrome (atau WAM) > Baterai > Tanpa batasan.",
  "peserta.closed.cause.android.2": "Jangan Ganggu menyala, atau notifikasi aplikasinya dimatikan: Pengaturan > Notifikasi > Notifikasi aplikasi.",
  "peserta.closed.cause.android.3": "Izin dicabut di Chrome: Setelan situs > Notifikasi > Izinkan.",
  "peserta.closed.cause.android.4": "Xiaomi, OPPO, Vivo, Huawei: nyalakan Mulai otomatis (Autostart) untuk Chrome dan WAM.",
  "peserta.closed.cause.desktop.1": "Browser harus sedang berjalan (boleh diminimalkan).",
  "peserta.closed.cause.desktop.2": "Mode Jangan Ganggu atau Focus Assist menyala di komputermu.",
  "peserta.closed.cause.desktop.3": "Izin untuk situs ini dicabut: ikon di kiri alamat > Setelan situs > Notifikasi > Izinkan.",
  "peserta.closed.cause.desktop.4": "Notifikasi browser dimatikan di sistem (Pengaturan sistem > Notifikasi).",
  "peserta.closed.cause.last": "Masih belum? Matikan notifikasi di sini, aktifkan lagi, lalu coba tes lagi. Kalau tetap gagal, hubungi panitia.",
} as const;
