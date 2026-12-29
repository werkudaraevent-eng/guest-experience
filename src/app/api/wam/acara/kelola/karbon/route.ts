import { z } from "zod";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { addCarbonExtra, changeCarbonExtra, removeCarbonExtra } from "@/lib/server/main-wam/panitia/carbon-extra";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

const body = z.object({ id: z.unknown().optional(), input: z.unknown().optional() });

/** What each method shares: the module on, Panitia WAM only (404 for others), the request from this site. */
async function open(request: Request) {
  const context = apiOnlyFor(await requireMainWamApi(), "kelola", "karbon");
  checkOrigin(request);
  return { context, ...validate(body, await readJson(request, 2_000)) };
}

/** POST {input}: adds an extra meal, trip or waste entry for the whole event. Every method answers with the list. */
export async function POST(request: Request) {
  return handle(async () => {
    const { context, input } = await open(request);
    return success(await addCarbonExtra(context, input, new Date()), "Catatan disimpan.");
  });
}

/** PUT {id, input}: changes one. */
export async function PUT(request: Request) {
  return handle(async () => {
    const { context, id, input } = await open(request);
    return success(await changeCarbonExtra(context, id, input, new Date()), "Catatan disimpan.");
  });
}

/** DELETE {id}: removes one. */
export async function DELETE(request: Request) {
  return handle(async () => {
    const { context, id } = await open(request);
    return success(await removeCarbonExtra(context, id), "Catatan dihapus.");
  });
}
