import { z } from "zod";
import { isNavigator } from "@/lib/main-wam/navigator";
import { navigatorNoteInputSchema } from "@/lib/main-wam/navigator-catatan";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, enforcePersonRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi, type MainWamContext } from "@/lib/server/main-wam/gate";
import { readNavigatorNote, saveNavigatorNote } from "@/lib/server/main-wam/navigator/notes";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** Catatanku is a Navigator's own: anyone else is refused before anything is read. */
function navigatorOnly(context: MainWamContext): MainWamContext {
  if (!isNavigator(context.viewer)) throw new ServiceError(403, "Catatanku hanya untuk Navigator WAM.");
  return context;
}

/** GET: my note on this session ({state, body, updatedAt}); `waiting` before the migration. Navigator WAM only. */
export function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { viewer } = navigatorOnly(await requireMainWamApi());
    const id = validate(z.uuid(), (await params).id);
    return success(await readNavigatorNote(viewer.id, id), "Catatan dimuat.");
  });
}

/** PUT {body}: keeps my note on this session (at most 1000 characters; empty clears it). Navigator WAM only. */
export function PUT(request: Request, { params }: Params) {
  return handle(async () => {
    const { viewer } = navigatorOnly(await requireMainWamApi());
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    const input = validate(navigatorNoteInputSchema, await readJson(request, 8_000));
    // Autosave while typing: generous, but a runaway loop still stops.
    await enforcePersonRateLimit("mw-navigator-catatan", viewer.id, 300);
    return success(await saveNavigatorNote(viewer.id, id, input.body, new Date()), "Catatan tersimpan.");
  });
}
