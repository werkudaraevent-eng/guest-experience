import { documentStartSchema } from "@/lib/pra-wam/documents";
import { checkOrigin, enforcePersonRateLimit, enforceRateLimit, handle, OFFICE_NETWORK_LIMIT, readJson, success, validate } from "@/lib/server/http";
import { startUpload } from "@/lib/server/pra-wam/documents";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** POST: agree a document's type and size, and answer where the browser puts it. */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    await enforceRateLimit(request, "pra-wam-upload", OFFICE_NETWORK_LIMIT);
    await enforcePersonRateLimit("pra-wam-upload", member.id, 30);
    return success(await startUpload(validate(documentStartSchema, await readJson(request, 4_000)), member), "Siap mengunggah.");
  });
}
