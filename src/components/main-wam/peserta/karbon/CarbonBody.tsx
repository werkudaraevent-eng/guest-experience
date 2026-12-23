import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { loadCarbonModel } from "@/lib/server/main-wam/peserta/carbon";
import { readPointRules } from "@/lib/server/main-wam/poin";
import { CarbonScreen } from "./CarbonScreen";

/** What E01 Jejak karbon shows, for both of its addresses; the page has already called the gate (module karbon). The points note follows Admin's rules. */
export async function CarbonBody({ context }: { context: MainWamContext }) {
  const [model, { rules }] = await Promise.all([loadCarbonModel(context, new Date()), readPointRules()]);
  return <CarbonScreen model={model} tour="auto" karbonPoints={rules.karbonPoints} />;
}
