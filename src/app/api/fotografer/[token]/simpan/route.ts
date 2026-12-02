import { uploadConfirmSchema } from "@/lib/main-wam/fotografer/schema";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { authorizeLink, confirmPortalUpload } from "@/lib/server/main-wam/fotografer/portal";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string }> };

/** POST {…the same as unggah, token}: the three files are in storage; check their sizes and first bytes, keep them, and keep the photo (shown in the app at once). */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    checkOrigin(request);
    const photographer = await authorizeLink(request, (await params).token);
    const input = validate(uploadConfirmSchema, await readJson(request, 2_000));
    return success(await confirmPortalUpload(photographer, input), "Terkirim.");
  });
}
