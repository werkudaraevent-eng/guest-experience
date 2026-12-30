import "server-only";
import { createPrivilegedClient } from "../../supabase/admin";
import { cardSummary, type CardSummary } from "@/lib/pra-wam/card-face";
import { catalogOf, columnsFor, viewOf, withFigures, type CardView, type PersonCardRow } from "../../pra-wam/cards";
import { currentForm } from "../../pra-wam/questionnaire";

/*
 * A player's alias (rancangan §3): the tokoh of their questionnaire card (Cerita Kita: one person per
 * tokoh, "1 dari 1"), with its persona and colours. No card (not filled in, no tokoh left, or before the
 * cards' migrations): null, and the game gives "Tokoh misterius #NN" (mw_quiz_join). Read once, when the
 * person joins; never fails the join.
 */

export type FigureAlias = { figure: string; alias: string; persona: string; colors: [string, string] };

/** The person's numbered card as it shows now; null without one. */
async function cardViewOf(employeeId: string): Promise<CardView | null> {
  try {
    const form = await currentForm();
    if (!form) return null;
    const catalog = await catalogOf(form.id);
    if (!catalog) return null;
    const { data, error } = await createPrivilegedClient().from("cq_person_cards").select(columnsFor(catalog))
      .eq("form_id", form.id).eq("employee_id", employeeId).eq("trial", false).maybeSingle();
    if (error || !data) return null;
    const row = data as unknown as PersonCardRow;
    // A card from before the tokoh gets its tokoh now, as on every page that shows cards.
    const [shown] = await withFigures(form, [row], catalog).catch(() => [row]);
    return viewOf(shown, catalog);
  } catch {
    return null;
  }
}

function aliasOf(view: CardView | null): FigureAlias | null {
  if (!view?.figure || !/^[a-z0-9-]{1,60}$/.test(view.figure.key)) return null;
  return { figure: view.figure.key, alias: view.figure.name.slice(0, 80), persona: view.character.class.slice(0, 60), colors: view.colors };
}

export const figureAlias = async (employeeId: string): Promise<FigureAlias | null> => aliasOf(await cardViewOf(employeeId));

/** Saya: the person's own card to show, with the same tokoh as the quiz; one read for both. */
export async function ownCard(employeeId: string): Promise<{ alias: FigureAlias | null; card: CardSummary | null }> {
  const view = await cardViewOf(employeeId);
  return { alias: aliasOf(view), card: view ? cardSummary(view) : null };
}
