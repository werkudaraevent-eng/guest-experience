import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PhotoRow, PhotographerRow } from "./store";

/* The team's way into Galeri: whose photos a Navigator sees and may delete, and that Admin can stop the uploads. */

let photos: PhotoRow[] = [];
let team: PhotographerRow | null = null;
const started: { clientId: string; limitBy: string }[] = [];
const asked: (string | undefined)[] = [];
const deleted: string[] = [];
const row = (over: Partial<PhotographerRow> = {}): PhotographerRow => ({ id: "x", name: "Tim WAM", studio: null, tokenHint: "", tokenMadeAt: "", expiresAt: null, revokedAt: null, createdBy: "", lastUploadAt: null, createdAt: "", ...over });

vi.mock("./store", () => ({
  ensureTeamEntry: async (id: string, name: string) => (team ??= row({ id, name })),
  photographerById: async () => team,
  photoById: async (id: string) => photos.find(photo => photo.id === id) ?? null,
}));
let running = "umum";
vi.mock("./portal", () => ({
  startPortalUpload: async (_team: PhotographerRow, input: { clientId: string }, _now: Date, limitBy: string) => { started.push({ clientId: input.clientId, limitBy }); return { kind: "selesai", id: "a" }; },
  confirmPortalUpload: async (_team: PhotographerRow, input: { clientId: string }) => ({ id: input.clientId }),
  ownPhotos: async (_team: PhotographerRow, query: { sender?: string }) => { asked.push(query.sender); return { items: [], next: null, total: 0, counts: null, migrated: true }; },
  deleteOwnPhoto: async (_team: PhotographerRow, id: string) => { deleted.push(id); },
  portalState: async () => ({ choices: [{ key: "umum" }, { key: "hari:2027-01-06" }], suggested: running, storageReady: true }),
}));

const { confirmTeamUpload, deleteTeamPhoto, senderMark, startTeamUpload, teamGallery } = await import("./team");
const intern = { id: "11111111-1111-4111-8111-111111111111", roles: [], position: "Intern" };
const other = { ...intern, id: "22222222-2222-4222-8222-222222222222" };
const panitia = { id: "33333333-3333-4333-8333-333333333333", roles: ["panitia" as const], position: "Staff" };
const input = { clientId: "A".repeat(32), albumKey: "umum", takenAt: "2027-01-06T10:00:00+07:00", width: 10, height: 10, size: 1, midSize: 1, thumbSize: 1 };
const NOW = new Date("2027-01-06T10:15:00+07:00");

beforeEach(() => { photos = []; team = null; started.length = 0; asked.length = 0; deleted.length = 0; running = "umum"; });

describe("the team's photos in Galeri", () => {
  it("marks each photo with its sender, the same in both steps, and paces each sender apart", async () => {
    await startTeamUpload(intern, input, NOW);
    await startTeamUpload(other, input, NOW);
    expect(started[0]).toEqual({ clientId: senderMark(intern.id) + "a".repeat(32), limitBy: intern.id });
    expect(started[1].clientId).not.toBe(started[0].clientId);
    expect(started[0].clientId).toMatch(/^[0-9a-f]{16,64}$/);
    expect((await confirmTeamUpload(intern, { ...input, token: "" }, NOW)).id).toBe(started[0].clientId);
    // The longest id the API lets in still fits the column.
    await startTeamUpload(intern, { ...input, clientId: "b".repeat(64) }, NOW);
    expect(started[2].clientId).toHaveLength(64);
  });

  it("lists a Navigator's own photos, and everyone's for Panitia WAM", async () => {
    expect((await teamGallery(intern, NOW)).all).toBe(false);
    expect((await teamGallery(panitia, NOW)).all).toBe(true);
    expect(asked).toEqual([senderMark(intern.id), undefined]);
  });

  it("opens on the session running now, else on today", async () => {
    expect((await teamGallery(intern, NOW)).suggested).toBe("hari:2027-01-06");
    expect((await teamGallery(intern, new Date("2026-12-28T10:00:00+07:00"))).suggested).toBe("umum");
    running = "sesi:x";
    expect((await teamGallery(intern, NOW)).suggested).toBe("sesi:x");
  });

  it("lets a Navigator delete their own photo only; Panitia WAM any", async () => {
    photos = [{ id: "p", clientId: senderMark(other.id) + "a".repeat(32) } as PhotoRow];
    await expect(deleteTeamPhoto(intern, "p")).rejects.toMatchObject({ status: 404 });
    expect(deleted).toEqual([]);
    await deleteTeamPhoto(other, "p");
    await deleteTeamPhoto(panitia, "p");
    expect(deleted).toEqual(["p", "p"]);
  });

  it("takes nothing while Admin has stopped it", async () => {
    team = row({ revokedAt: "2027-01-06T00:00:00Z" });
    await expect(startTeamUpload(intern, input, NOW)).rejects.toMatchObject({ status: 409 });
    expect((await teamGallery(intern, NOW)).open).toBe(false);
  });
});
