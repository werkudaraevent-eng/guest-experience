import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { InviteOverview } from "@/lib/pra-wam/invitation-admin";
import { PraWamInvitations } from "./PraWamInvitations";

afterEach(cleanup);

const overview: InviteOverview = {
  migrated: true,
  totals: { total: 3, hadir: 1, izin: 1, belum: 1 },
  sessions: [
    { id: "s1", title: "Accounting × BOD", startsAt: "2026-12-16T06:30:00Z", endsAt: "2026-12-16T08:30:00Z", place: "Vasuki", status: "terbit", counts: { total: 3, hadir: 1, izin: 1, belum: 1 },
      people: [{ id: "a", name: "Ayu Lestari", department: "Accounting", status: "hadir" }, { id: "b", name: "Budi Santoso", department: "Accounting", status: "izin" }, { id: "c", name: "Citra Dewi", department: "Accounting", status: null }] },
    { id: "s2", title: "Draf × BOD", startsAt: null, endsAt: null, place: "", status: "draf", counts: { total: 0, hadir: 0, izin: 0, belum: 0 }, people: [] },
  ],
};

it("shows the live totals, each session's counts and the people by answer", () => {
  render(<PraWamInvitations overview={overview} migration="202612140001_wam_invitation.sql" crumbs={[]} title="Undangan" />);
  expect(screen.getByRole("heading", { level: 1, name: "Undangan" })).toBeTruthy();
  expect(screen.getByRole("link", { name: /Kelola sesi/ }).getAttribute("href")).toBe("/wam/manage/sessions");
  const live = screen.getByRole("region", { name: "Accounting × BOD" });
  expect(within(live).getByText("Hadir 1")).toBeTruthy();
  expect(within(live).getByText("Berhalangan 1")).toBeTruthy();
  expect(within(live).getByText("Belum menjawab 1")).toBeTruthy();
  expect(within(live).getByText("Citra Dewi")).toBeTruthy();
  expect(within(live).getByText("Ayu Lestari")).toBeTruthy();
  expect(within(live).getByText(/Vasuki/)).toBeTruthy();
  expect(screen.getByText("Belum terbit", { exact: false })).toBeTruthy();
});

it("explains what is missing: the migration, or no invitation session yet", () => {
  const { rerender } = render(<PraWamInvitations overview={{ migrated: false, sessions: [], totals: { total: 0, hadir: 0, izin: 0, belum: 0 } }} migration="202612140001_wam_invitation.sql" />);
  expect(screen.getByText(/menunggu migrasi 202612140001_wam_invitation\.sql/)).toBeTruthy();
  rerender(<PraWamInvitations overview={{ migrated: true, sessions: [], totals: { total: 0, hadir: 0, izin: 0, belum: 0 } }} migration="202612140001_wam_invitation.sql" />);
  expect(screen.getByText(/Belum ada sesi undangan/)).toBeTruthy();
});
