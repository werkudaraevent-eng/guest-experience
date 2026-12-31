import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleSession, sampleSettings, sampleViewers } from "@/lib/main-wam/sample";
import type { MwSession } from "@/lib/main-wam/types";

/*
 * Momen's first-paint screens list only the sessions a participant may see: with module Ceklis off the
 * Persiapan agendas (dated before the first day) are left out of the sheets and the camera, as in
 * Beranda and Agenda ("modul mati tidak meninggalkan jejak").
 */

const state = vi.hoisted(() => ({ sessions: [] as MwSession[], unseen: [] as unknown[], all: [] as unknown[] }));
vi.mock("../read", () => ({ allSessions: async () => ({ data: state.sessions, migrated: true }) }));
vi.mock("../lang", () => ({ readLang: async () => "id" }));
vi.mock("./feed", () => ({
  listFeed: async (_context: unknown, query: { mode: string }) => {
    const items = query.mode === "baru" ? state.unseen : state.all;
    return { items, next: null, total: items.length, migrated: true };
  },
  sessionCounts: async () => [],
  feedPhotos: async () => [],
  photoRecord: async () => null,
}));

const { cameraScreen, stackScreen } = await import("./screens");

const NOW = new Date("2027-01-04T10:00:00+07:00");
const prep: MwSession = { ...sampleSession("kumpul"), id: "00000000-0000-4000-8000-0000000000a1", title: "Persiapan berangkat", startsAt: "2027-01-02T09:00:00+07:00", endsAt: null };
const day: MwSession = { ...sampleSession("kumpul"), id: "00000000-0000-4000-8000-0000000000b1", title: "Kumpul" };
const context = (ceklis: boolean) => {
  const settings = sampleSettings();
  return { viewer: sampleViewers.peserta, settings: { ...settings, modules: { ...settings.modules, ceklis } } };
};

beforeEach(() => { state.sessions = [prep, day]; state.unseen = []; state.all = []; });

describe("the Instan screen", () => {
  const open = () => stackScreen(context(true), {}, NOW, { instan: true });

  it("never brings a seen photo back: with all of them seen the stack is empty and says so", async () => {
    state.all = [{ id: "a" }, { id: "b" }];
    expect(await open()).toMatchObject({ mode: "baru", instan: true, items: [], total: 0, anyPhotos: true });
  });

  it("holds the unseen ones only, and knows when there is no Instan at all", async () => {
    expect(await open()).toMatchObject({ mode: "baru", items: [], anyPhotos: false });
    state.all = [{ id: "a" }, { id: "b" }];
    state.unseen = [{ id: "b" }];
    expect(await open()).toMatchObject({ mode: "baru", items: [{ id: "b" }], total: 1, anyPhotos: true });
  });
});

describe("Momen's sessions follow module Ceklis", () => {
  it("camera: the Persiapan agenda is there only while Ceklis is on", async () => {
    expect((await cameraScreen(context(true), {}, NOW)).sessions.map(session => session.title)).toEqual(["Persiapan berangkat", "Kumpul"]);
    expect((await cameraScreen(context(false), {}, NOW)).sessions.map(session => session.title)).toEqual(["Kumpul"]);
  });

  it("stack: the filter sheet's sessions follow it too", async () => {
    expect((await stackScreen(context(true), {}, NOW)).sessions.map(session => session.title)).toContain("Persiapan berangkat");
    expect((await stackScreen(context(false), {}, NOW)).sessions.map(session => session.title)).not.toContain("Persiapan berangkat");
  });
});
