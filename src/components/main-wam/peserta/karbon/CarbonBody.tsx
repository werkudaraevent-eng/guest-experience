import { isNavigator } from "@/lib/main-wam/navigator";
import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { loadCarbonModel } from "@/lib/server/main-wam/peserta/carbon";
import { readPointRules } from "@/lib/server/main-wam/poin";
import { CarbonScreen } from "./CarbonScreen";

/**
 * What E01 Jejak karbon shows, for both of its addresses; the page has already called the gate (module karbon). The points note
 * follows Admin's rules. A Navigator WAM gets the same calculator without the points note (they earn none) and a row to help
 * participants who have not filled theirs.
 */
export async function CarbonBody({ context }: { context: MainWamContext }) {
  const navigator = isNavigator(context.viewer);
  const [model, { rules }] = await Promise.all([loadCarbonModel(context, new Date()), readPointRules()]);
  return <CarbonScreen model={model} tour="auto" karbonPoints={navigator ? null : rules.karbonPoints} navigatorHelp={navigator} />;
}
