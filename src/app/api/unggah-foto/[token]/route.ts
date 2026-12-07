import { uploadRequestSchema } from "@/lib/gallery";
import { startLinkUpload } from "@/lib/server/gallery-links";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: start one photo upload through a gallery upload link (no sign-in; the link is the secret). */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "gallery-link-upload", 900);
    const { token } = await params;
    const input = validate(uploadRequestSchema, await readJson(request, 5_000));
    return success(await startLinkUpload(token, input), "Unggahan disiapkan.");
  });
}
