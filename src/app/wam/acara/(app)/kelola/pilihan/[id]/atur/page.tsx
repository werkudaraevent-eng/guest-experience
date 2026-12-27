import { notFound } from "next/navigation";
import { QuotaScreen } from "@/components/main-wam/pilihan/QuotaScreen";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { choiceResult } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Atur kuota · WAM", robots: { index: false } };

/** Atur kuota: the total, each option's places and the closing time of one choice. Panitia and Admin WAM only. */
export default async function ChoiceQuotaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await requireActionPage("kelola", mainWamPath.choiceEdit(id));
  const result = await choiceResult(context, id);
  if (!result?.editable) notFound();
  return <QuotaScreen key={result.id} result={result} now={new Date().toISOString()} />;
}
