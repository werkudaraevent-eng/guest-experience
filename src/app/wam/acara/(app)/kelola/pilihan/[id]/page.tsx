import { notFound } from "next/navigation";
import { ChoiceResultScreen } from "@/components/main-wam/pilihan/ChoiceResults";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { choiceResult } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hasil pilihan · WAM", robots: { index: false } };

/** One choice's result: who picked what, and who has not answered. Panitia and Admin WAM only. */
export default async function ChoiceResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await requireActionPage("kelola", mainWamPath.choiceManage(id));
  const result = await choiceResult(context, id);
  if (!result) notFound();
  return <ChoiceResultScreen key={result.id} result={result} now={new Date().toISOString()} />;
}
