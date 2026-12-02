import { uploadStartSchema } from "@/lib/main-wam/fotografer/schema";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { authorizeLink, startPortalUpload } from "@/lib/server/main-wam/fotografer/portal";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string }> };

/**
 * POST {clientId, albumKey, takenAt, width, height, size, midSize, thumbSize}: three upload addresses (the 2560, 640 and 320 px
 * copies; type and size signed) and a token, or the photo already kept (a repeat, or one the admin deleted). The files go
 * straight to storage, never through this server.
 */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    checkOrigin(request);
    const photographer = await authorizeLink(request, (await params).token);
    const input = validate(uploadStartSchema, await readJson(request, 2_000));
    return success(await startPortalUpload(photographer, input), "Siap mengirim.");
  });
}
