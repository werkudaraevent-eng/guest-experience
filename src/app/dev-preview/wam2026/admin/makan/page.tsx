import { notFound } from "next/navigation";
import { MealsAdmin } from "@/components/admin/wam-acara/makan/MealsAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { PageHeader } from "@/components/console";
import { translator } from "@/lib/main-wam/i18n";
import { MEALS, mealsResult, questionsOf, type MealsBoard } from "@/lib/main-wam/makan";
import { AdminPreviewFrame, previewFlags } from "../Frame";

export const dynamic = "force-dynamic";

const NAMES = ["Rani", "Bima", "Citra", "Dodi", "Eka", "Fajar", "Gita", "Hadi", "Intan", "Joko", "Kirana", "Lukman"];

/** Admin WAM 2026 → Menu makan with invented people (404 in production): ?isi=kosong, ?migrasi=belum, ?tampil=tidak, ?simpan=ya (its buttons call the API). */
export default async function DevAdminMakan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { waiting, empty } = previewFlags(params);
  const people = NAMES.map((name, index) => ({ id: `p${index}`, name: `${name} Contoh`, department: index % 2 ? "Finance" : "CoE" }));
  const picks = new Map(empty ? [] : people.slice(0, 9).map((person, row) => [person.id,
    Object.fromEntries(MEALS.slice(0, row > 6 ? 1 : 3).flatMap(meal => questionsOf(meal).map((group, column) => [group.id, group.options[(row * 3 + column) % group.options.length].id])))]));
  const board: MealsBoard = { migrated: !waiting, active: params.tampil !== "tidak", closesAt: "2026-12-31T16:59:00Z", closed: false, testing: true, version: 0, editable: true, ...mealsResult(MEALS, people, picks, translator("id")) };
  return <AdminPreviewFrame current="makan">
    <PageHeader crumbs={wamAcaraCrumbs("makan")} title="Menu makan" subtitle="Vote menu makan Day 1, Day 2, dan Day 4." />
    <MealsAdmin initial={board} preview={params.simpan !== "ya"} />
  </AdminPreviewFrame>;
}
