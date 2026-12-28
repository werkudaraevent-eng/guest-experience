import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
import { Frame } from "../Frame";
import { AwardSeatBox } from "@/components/main-wam/peserta/meja-award/AwardSeat";
import { awardPlanFor } from "@/lib/main-wam/award-seating";
import { SAMPLE_AWARD_VIEWER, sampleAwardPlan } from "@/lib/main-wam/award-seating-sample";
import { mainWamPath } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Mejamu (Award Night's Detail sesi box) with 59 invented guests (404 in production): ?siapa=g1-1 (a BOD guest), ?siapa=tamu-1 (no kelompok), ?siapa=kosong (no seat yet). */
export default async function PreviewAwardSeat({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { tables, seats, names } = sampleAwardPlan();
  const me = params.siapa === "kosong" ? "tamu-tanpa-meja" : params.siapa ?? SAMPLE_AWARD_VIEWER;
  const plan = awardPlanFor(tables, seats, me, names)!;
  return <Frame path={mainWamPath.agenda()} now={new Date("2027-01-07T09:00:00+07:00")} lang={previewLang(params)}>
    <div style={{ padding: 16 }}><AwardSeatBox plan={plan} /></div>
  </Frame>;
}
