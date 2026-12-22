import { ChoiceResultsScreen } from "@/components/main-wam/pilihan/ChoiceResults";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { choiceResults } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hasil pilihan · WAM", robots: { index: false } };

/** Hasil pilihan (21c): every choice sent with an announcement and its numbers. Panitia and Admin WAM only. */
export default async function ChoiceResultsPage() {
  const context = await requireActionPage("kelola", mainWamPath.choicesManage);
  const data = await choiceResults(context);
  return <ChoiceResultsScreen migrated={data.migrated} choices={data.choices} now={new Date().toISOString()} />;
}
