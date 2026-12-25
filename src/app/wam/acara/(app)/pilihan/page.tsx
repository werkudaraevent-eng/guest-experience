import { ChoicesScreen } from "@/components/main-wam/pilihan/ChoicesScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { choicesForMe } from "@/lib/server/main-wam/pilihan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pilihan · WAM", robots: { index: false } };

/** Pilihan peserta (21c): the choices that reached me, open first. The gate first; only what reached me. */
export default async function ChoicesPage() {
  const context = await requireMainWamPage(mainWamPath.choices);
  const data = await choicesForMe(context, new Date());
  return <KeepScreen><ChoicesScreen migrated={data.migrated} choices={data.choices} /></KeepScreen>;
}
