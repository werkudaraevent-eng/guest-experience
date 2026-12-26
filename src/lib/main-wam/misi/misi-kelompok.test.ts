import { describe, expect, it } from "vitest";
import { groupPointsOf, groupShares, missionItems, withGroupProofs } from "./missions";
import type { MwCompletion, MwMission } from "./types";

/*
 * Misi kelompok: one proof stands for the whole kelompok (the best one of anyone in it, the sends
 * added up), while Misi mandiri keep the person's own proof. Made-up ids and names only.
 */
const mission = (id: string, scope: "kelompok" | "mandiri"): MwMission => ({
  id, title: id, description: "", kind: "foto", points: 50, placeName: "", latitude: null, longitude: null, radiusM: null, sessionId: null,
  credit: "panitia", review: false, opensAt: null, closesAt: null, sort: 1, active: true, rules: [{ type: "foto_langsung" }, { type: "batas_kali", times: 3 }], scope,
});
const proof = (missionId: string, employeeId: string, status: MwCompletion["status"], createdAt = "2027-01-05T10:00:00+07:00"): MwCompletion => ({
  id: `${missionId}-${employeeId}`, missionId, employeeId, source: "foto", status, hasProof: true, latitude: null, longitude: null, accuracyM: null, distanceM: null,
  takenAt: null, note: "", reviewedBy: null, reviewedAt: null, reviewNote: "", createdAt, attempts: 1, photoId: null, checkResult: null,
});
const names = (id: string) => ({ teman: "Teman Satu", teman2: "Teman Dua" } as Record<string, string>)[id] ?? id;

describe("withGroupProofs", () => {
  const missions = [mission("k1", "kelompok"), mission("k2", "kelompok"), mission("m1", "mandiri")];

  it("lets a groupmate's approved proof count for the kelompok, naming who sent it", () => {
    const merged = withGroupProofs([proof("k1", "aku", "ditolak")], [proof("k1", "teman", "disetujui")], missions, "aku", names);
    expect(merged).toEqual([expect.objectContaining({ missionId: "k1", status: "disetujui", sentBy: "Teman Satu", attempts: 2 })]);
  });

  it("keeps the person's own proof unnamed and never shares a mandiri proof", () => {
    const merged = withGroupProofs([proof("k2", "aku", "dikirim"), proof("m1", "aku", "disetujui")], [proof("m1", "teman", "ditolak")], missions, "aku", names);
    expect(merged.find(row => row.missionId === "k2")).toMatchObject({ status: "dikirim", sentBy: null });
    expect(merged.filter(row => row.missionId === "m1")).toEqual([expect.objectContaining({ employeeId: "aku", sentBy: null })]);
  });

  it("prefers a waiting proof over a turned-down one, the latest on a tie", () => {
    const merged = withGroupProofs([], [proof("k1", "teman", "ditolak"), proof("k1", "teman2", "perlu_ditinjau", "2027-01-05T09:00:00+07:00")], missions, "aku", names);
    expect(merged[0]).toMatchObject({ status: "perlu_ditinjau", sentBy: "Teman Dua", attempts: 2 });
  });

  it("gives each item its scope, so the Misi tabs can split them", () => {
    const items = missionItems(missions, withGroupProofs([], [proof("k1", "teman", "disetujui")], missions, "aku", names), {
      sessions: [], settings: { defaultRadiusM: 50 }, now: new Date("2027-01-05T12:00:00+07:00"),
    });
    expect(items.map(item => [item.id, item.scope, item.status, item.sentBy])).toEqual([
      ["k1", "kelompok", "done", "Teman Satu"], ["k2", "kelompok", "todo", null], ["m1", "mandiri", "todo", null],
    ]);
  });
});

describe("groupPointsOf", () => {
  it("adds the average of all members' Misi mandiri to the kelompok's own approved Misi kelompok", () => {
    const items = [
      { scope: "kelompok" as const, status: "done" as const, points: 100 },
      { scope: "kelompok" as const, status: "pending" as const, points: 80 },
      { scope: "mandiri" as const, status: "done" as const, points: 50 },
    ];
    expect(groupPointsOf(items, [50, 40, 0])).toEqual({ total: 130, kelompok: 100, mandiri: 30 });
  });
});

describe("groupShares", () => {
  it("splits each kelompok's Misi kelompok points evenly, counting a mission once per kelompok", () => {
    const members = [
      { employeeId: "a1", groupId: "A" }, { employeeId: "a2", groupId: "A" }, { employeeId: "a3", groupId: "A" },
      { employeeId: "b1", groupId: "B" }, { employeeId: "b2", groupId: "B" },
    ];
    const entries = [
      { employeeId: "a1", points: 120, missionId: "k1" },
      { employeeId: "a2", points: 120, missionId: "k1" },
      { employeeId: "a2", points: 30, missionId: "k2" },
      { employeeId: "a3", points: 100, missionId: "m1" },
      { employeeId: "b1", points: 50, missionId: "k2" },
    ];
    const shares = groupShares(entries, new Set(["k1", "k2"]), members);
    expect(shares.get("a1")).toBe(50);
    expect(shares.get("a3")).toBe(50);
    expect(shares.get("b2")).toBe(25);
  });
});
