import { describe, expect, it } from "vitest";
import { notePushDelivery, notePushTopic, noteTone } from "./notify";

/* A note's tone: Beranda's pinned banner and N01 (P02__status: "Jam kumpul berubah" is a warning). */

describe("noteTone", () => {
  it("a schedule change is a warning: kind jadwal, or an announcement whose title says something changed", () => {
    expect(noteTone({ kind: "jadwal", title: "Jadwal berubah" })).toBe("warning");
    for (const title of ["Jam kumpul berubah", "Makan siang dimundurkan", "Sesi sore dibatalkan", "Team building pindah ke Aula", "Gala dinner ditunda 30 menit", "Perubahan bus pulang"]) {
      expect(noteTone({ kind: "pengumuman", title })).toBe("warning");
    }
  });

  it("other news is info", () => {
    expect(noteTone({ kind: "pengumuman", title: "Team building mulai 15.00 di Lawn" })).toBe("info");
    expect(noteTone({ kind: "pengumuman", title: "Pindahan" })).toBe("info");
    expect(noteTone({ kind: "momen", title: "Ubah foto profil" })).toBe("info");
    // Only an announcement's title counts, not other kinds that happen to say it.
    expect(noteTone({ kind: "kamar", title: "Kamarmu berubah" })).toBe("info");
  });

  it("the tone panitia chose wins over the rule", () => {
    expect(noteTone({ kind: "pengumuman", title: "Bawa jaket", tone: "warning" })).toBe("warning");
    expect(noteTone({ kind: "pengumuman", title: "Jam kumpul berubah", tone: "info" })).toBe("info");
    expect(noteTone({ kind: "pengumuman", title: "Bawa jaket", tone: "rusak" })).toBe("info");
  });
});

describe("notePushDelivery: how long and how urgently the push service tries", () => {
  it("an announcement waits 24 hours, a schedule change 6, 'Kuis dimulai' 15 minutes, all waking a sleeping phone", () => {
    expect(notePushDelivery("pengumuman")).toEqual({ ttl: 24 * 3600, urgency: "high" });
    expect(notePushDelivery("jadwal")).toEqual({ ttl: 6 * 3600, urgency: "high" });
    expect(notePushDelivery("kuis")).toEqual({ ttl: 15 * 60, urgency: "high" });
  });

  it("the other kinds wait 12 hours, and wake a sleeping phone too", () => {
    for (const kind of ["absen", "silent", "voting", "survei", "kamar", "momen", "lain"] as const) expect(notePushDelivery(kind)).toEqual({ ttl: 12 * 3600, urgency: "high" });
  });
});

describe("notePushTopic: what rings the phone", () => {
  it("a kiriman spesial rings (not in quiet hours); the app's other small news stays in the bell", () => {
    expect(notePushTopic("lain", { special: true })).toBe("forum");
    expect(notePushTopic("lain")).toBeNull();
    expect(notePushTopic("momen")).toBeNull();
  });
});
