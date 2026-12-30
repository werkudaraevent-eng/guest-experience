import { describe, expect, it } from "vitest";
import { settingsPatch, settingsFromRow } from "./settings";
import { isWorkshop, spillGuide, spillHidesVote, spillSession, spillTexts } from "./spill";

const KARYA = "11111111-1111-4111-8111-111111111111", BEBAS = "22222222-2222-4222-8222-222222222222", LAIN = "33333333-3333-4333-8333-333333333333", HARI_LAIN = "44444444-4444-4444-8444-444444444444";
const sessions = [
  { id: BEBAS, title: "Waktu Bebas dan Theme Park", description: "Bermain. Kelompok menyiapkan karya.", startsAt: "2027-01-06T02:30:00Z" },
  { id: KARYA, title: "Gelar Karya", description: "Tiap kelompok memaparkan karya.", startsAt: "2027-01-06T07:00:00Z" },
  { id: LAIN, title: "Pasar Experience", description: "Jalan pagi ke pasar.", startsAt: "2027-01-05T23:00:00Z" },
  { id: HARI_LAIN, title: "Waktu bebas", description: "Istirahat.", startsAt: "2027-01-07T07:00:00Z" },
];
const spill = { texts: spillTexts(sessions) };

describe("Spill Gelar Karya", () => {
  it("shortens Gelar Karya and the free time on its day, and leaves the others", () => {
    expect(Object.keys(spill.texts).sort()).toEqual([KARYA, BEBAS]);
    const shown = sessions.map(session => spillSession(session, spill));
    expect(JSON.stringify(shown)).not.toMatch(/karya/i);
    // The dresscode finds this session by "theme park" in its title.
    expect(shown[0].title).toBe("Waktu Bebas dan Theme Park");
    expect(shown.slice(2)).toEqual(sessions.slice(2));
    expect(spillSession(sessions[1], undefined)).toBe(sessions[1]);
    expect(spillTexts(sessions.filter(session => session.id !== KARYA))).toEqual({});
  });

  it("keeps a session short after Admin renames it", () => {
    expect(spillSession({ ...sessions[1], title: "Panggung Karya" }, spill).title).toBe("Sesi Kelompok");
  });

  it("covers the session under its new name too", () => {
    for (const title of ["Contoh Workshop", "Contoh Lab"]) {
      const renamed = sessions.map(session => session.id === KARYA ? { ...session, title } : session);
      expect(Object.keys(spillTexts(renamed)).sort()).toEqual([KARYA, BEBAS]);
      expect(spillHidesVote({ title, status: "menunggu" }, spill)).toBe(true);
    }
    expect(isWorkshop("Labirin dan kolaborasi")).toBe(false);
    // The time to prepare for it is not the session itself.
    expect(isWorkshop("Persiapan Pitching Contoh Lab")).toBe(false);
    expect(spillGuide({ body: "Karaoke: tampil.\n\nWorkshop: tiap kelompok memaparkan karya." }, spill).body).toBe("Karaoke: tampil.");
  });

  it("drops only the guide paragraph that names it", () => {
    const guide = { body: "Karaoke Battle: tampil.\n\nGelar Karya: tiap kelompok memaparkan karya.\n\nFoto dari lokasi." };
    expect(spillGuide(guide, spill).body).toBe("Karaoke Battle: tampil.\n\nFoto dari lokasi.");
    expect(spillGuide(guide, undefined)).toBe(guide);
  });

  it("hides the waiting vote only, never one that was opened", () => {
    expect(spillHidesVote({ title: "Gelar Karya", status: "menunggu" }, spill)).toBe(true);
    expect(spillHidesVote({ title: "Gelar Karya", status: "dibuka" }, spill)).toBe(false);
    expect(spillHidesVote({ title: "Kostum terbaik", status: "menunggu" }, spill)).toBe(false);
    expect(spillHidesVote({ title: "Gelar Karya", status: "menunggu" }, undefined)).toBe(false);
  });

  it("survives a save in Pengaturan, and is open when nothing is stored", () => {
    const saved = settingsFromRow({ module_config: { spill } });
    expect(saved.moduleConfig.spill).toEqual(spill);
    expect(settingsPatch(saved, { moduleConfig: { demo: true } }).module_config).toMatchObject({ demo: true, spill });
    expect(settingsFromRow({ module_config: {} }).moduleConfig).not.toHaveProperty("spill");
    expect(settingsFromRow({ module_config: { spill: { texts: { x: 1 } } } }).moduleConfig.spill).toEqual({ texts: {} });
  });
});
