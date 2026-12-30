import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromLocal, HOTEL_DEFAULT } from "@/lib/main-wam/peta/geo";
import { MW_WAITING_MESSAGE } from "../errors";

/*
 * The map's server rules without a database: the participant's map reads the tables when they are there, the bundled places while they
 * are not (or are empty, or the database does not answer); Admin lists the same bundled places read-only before the migration, answers
 * every save with "menunggu pembaruan sistem" (503, no raw error), and, once migrated, refuses a point beyond 3 km in the exact words.
 */

vi.mock("react", async importActual => ({ ...(await importActual<object>()), cache: <T,>(fn: T) => fn }));

type Raw = Record<string, unknown>;
const db: { migrated: boolean; places: Raw[]; center: Raw | null; down: boolean; saved: Raw[]; changed: { id: string; patch: Raw }[]; centers: Raw[] } = { migrated: true, places: [], center: null, down: false, saved: [], changed: [], centers: [] };

vi.mock("./store", () => {
  const readPlaceRows = async () => { if (db.down) throw new Error("fetch failed"); return { data: db.migrated ? db.places : [], migrated: db.migrated }; };
  const readCenterRow = async () => { if (db.down) throw new Error("fetch failed"); return { data: db.migrated ? db.center : null, migrated: db.migrated }; };
  return {
  readPlaceRows, readCenterRow, shownPlaceRows: readPlaceRows, shownCenterRow: readCenterRow,
  insertPlaceRow: async (row: Raw) => { db.saved.push(row); return { ...row, active: true, source: "panitia" }; },
  updatePlaceRow: async (id: string, patch: Raw) => { db.changed.push({ id, patch }); const found = db.places.find(place => place.id === id); return found ? { ...found, ...patch } : null; },
  upsertCenterRow: async (input: Raw) => { db.centers.push(input); return { id: 1, ...input }; },
  };
});

const { loadPeta, loadPetaForParticipant } = await import("./read");
const { adminPeta, createPlace, setCenter, updatePlace } = await import("./admin");

const row = (id: string, over: Raw = {}): Raw => ({ id, category: "makan", name: `Warung ${id}`, address: null, lat: HOTEL_DEFAULT.lat + 0.001, lng: HOTEL_DEFAULT.lng, phone: null, hours: null, note: null, maps_url: null, active: true, sort: 1, source: "panitia", ...over });
const inside = fromLocal(HOTEL_DEFAULT, { x: 800, y: 0 });
const beyond = fromLocal(HOTEL_DEFAULT, { x: 3200, y: 0 });

beforeEach(() => { db.migrated = true; db.places = []; db.center = { name: HOTEL_DEFAULT.name, lat: HOTEL_DEFAULT.lat, lng: HOTEL_DEFAULT.lng }; db.down = false; db.saved = []; db.changed = []; db.centers = []; vi.spyOn(console, "warn").mockImplementation(() => {}); });

describe("the participant's map reads", () => {
  it("the bundled places before the migration (the table is not there)", async () => {
    db.migrated = false;
    const data = await loadPeta();
    expect(data.migrated).toBe(false);
    expect(data.seeded).toBe(true);
    expect(data.places).toHaveLength(78);
    expect(data.center).toEqual(HOTEL_DEFAULT);
  });
  it("the bundled places while the table is empty", async () => {
    const data = await loadPeta();
    expect(data.migrated).toBe(true);
    expect(data.seeded).toBe(true);
    expect(data.places).toHaveLength(78);
  });
  it("the table's rows once it has some, hiding what panitia switched off", async () => {
    db.places = [row("a"), row("b", { active: false }), row("c", { category: "atm", phone: "(021) 1500046" })];
    const shown = await loadPetaForParticipant();
    expect(shown.places.map(place => place.id).sort()).toEqual(["a", "c"]);
    expect(shown.places.find(place => place.id === "c")?.phone).toBeNull();
  });
  it("never an error page: the bundled places when the database does not answer", async () => {
    db.down = true;
    const shown = await loadPetaForParticipant();
    expect(shown.places).toHaveLength(78);
    expect(shown.center).toEqual(HOTEL_DEFAULT);
  });
  it("a centre panitia replaced, and only the places inside 3 km of it", async () => {
    db.places = [row("dekat", { lat: inside.lat, lng: inside.lng }), row("jauh", { lat: beyond.lat, lng: beyond.lng })];
    const shown = await loadPetaForParticipant();
    expect(shown.places.map(place => place.id)).toEqual(["dekat"]);
  });
});

describe("Admin before the migration", () => {
  beforeEach(() => { db.migrated = false; });
  it("lists the bundled places, marked, to read", async () => {
    const board = await adminPeta();
    expect(board.migrated).toBe(false);
    expect(board.seeded).toBe(true);
    expect(board.places).toHaveLength(78);
  });
  it("answers every save with 'menunggu pembaruan sistem', never a raw error", async () => {
    const input = { name: "Warung Baru", category: "makan" as const, lat: inside.lat, lng: inside.lng };
    const attempts = [
      () => createPlace(input, "Admin Contoh"),
      () => updatePlace("gms-batu", { active: false }, "Admin Contoh"),
      () => setCenter({ name: "Hotel", lat: inside.lat, lng: inside.lng }, "Admin Contoh"),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toMatchObject({ status: 503, message: MW_WAITING_MESSAGE });
    expect(MW_WAITING_MESSAGE).toContain("menunggu pembaruan sistem");
    expect(db.saved).toEqual([]);
    expect(db.changed).toEqual([]);
    expect(db.centers).toEqual([]);
  });
});

describe("Admin after the migration", () => {
  it("saves a point inside the circle, active, the next in its category", async () => {
    db.places = [row("a", { sort: 4 })];
    const place = await createPlace({ name: " Warung Baru ", category: "makan", lat: inside.lat, lng: inside.lng, hours: " ", note: "Parkir di depan" }, "Admin Contoh");
    expect(db.saved).toHaveLength(1);
    expect(db.saved[0]).toMatchObject({ name: "Warung Baru", category: "makan", sort: 5, active: true, hours: null, note: "Parkir di depan" });
    expect(place.inside).toBe(true);
  });
  it("refuses a point beyond 3 km in the exact words, and saves nothing", async () => {
    const attempt = createPlace({ name: "Terlalu jauh", category: "wisata", lat: beyond.lat, lng: beyond.lng }, "Admin Contoh");
    await expect(attempt).rejects.toMatchObject({ status: 422, message: "Titik ini 3,2 km dari hotel, di luar batas peta" });
    expect(db.saved).toEqual([]);
  });
  it("refuses to move a place beyond 3 km, and lets a switch through without coordinates", async () => {
    db.places = [row("a")];
    await expect(updatePlace("a", { lat: beyond.lat, lng: beyond.lng }, "Admin Contoh")).rejects.toMatchObject({ status: 422, message: expect.stringMatching(/^Titik ini 3,\d km dari hotel, di luar batas peta$/) });
    await updatePlace("a", { active: false }, "Admin Contoh");
    expect(db.changed).toEqual([{ id: "a", patch: { active: false } }]);
  });
  it("says so when the place is not there, and when nothing changes", async () => {
    await expect(updatePlace("tidak-ada", { active: false }, "Admin Contoh")).rejects.toMatchObject({ status: 404 });
    await expect(updatePlace("a", {}, "Admin Contoh")).rejects.toMatchObject({ status: 422 });
  });
  it("replaces the centre point, the radius is not part of it", async () => {
    const saved = await setCenter({ name: " Hotel Baru ", lat: inside.lat, lng: inside.lng }, "Admin Contoh");
    expect(db.centers).toEqual([{ name: "Hotel Baru", lat: inside.lat, lng: inside.lng }]);
    expect(saved).toEqual({ name: "Hotel Baru", lat: inside.lat, lng: inside.lng });
  });
  it("marks the places that fall outside a replaced centre", async () => {
    db.places = [row("a")];
    db.center = { name: "Hotel jauh", ...fromLocal(HOTEL_DEFAULT, { x: 2500, y: 2500 }) };
    const board = await adminPeta();
    expect(board.counts.outside).toBe(1);
    expect(board.baseOutOfDate).toBe(true);
  });
});
