import { notFound } from "next/navigation";
import { ChoiceScreen } from "@/components/main-wam/pilihan/ChoiceScreen";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { choiceForMe } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pilihan · WAM", robots: { index: false } };

/** One choice to answer (P02–P06). A choice that did not reach me is not found. */
export default async function ChoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await requireMainWamPage(mainWamPath.choice(id));
  const choice = await choiceForMe(context, id, new Date());
  if (!choice) notFound();
  return <ChoiceScreen key={choice.id} choice={choice} />;
}
