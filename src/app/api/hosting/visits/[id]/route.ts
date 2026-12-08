import { z } from "zod";
import { patchVisitSchema } from "@/lib/hosting/schemas";
import { viewerOf } from "@/lib/server/hosting/access";
import { patchVisit } from "@/lib/server/hosting/visits";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");

/** PATCH {kind: event|extras|details|tv|minisite|ga|cancel|guest-sent, …}: one change by the owner or HR/GA. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    const id = validate(idSchema, (await context.params).id);
    const patch = validate(patchVisitSchema, await readJson(request, 20_000));
    return success(await patchVisit(await viewerOf(member), id, patch), "Tersimpan.");
  });
}
