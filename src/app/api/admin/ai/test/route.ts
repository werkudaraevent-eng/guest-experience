import { aiTestSchema } from "@/lib/ai/settings";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireSuperAdmin } from "@/lib/server/admin-session";
import { testProvider } from "@/lib/server/ai/assistant";
import { readAiSettings } from "@/lib/server/ai/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Super admin only: a small request to one provider with its saved key, model and effort; the result is saved. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireSuperAdmin();
    checkOrigin(request);
    const { provider } = validate(aiTestSchema, await readJson(request, 2_000));
    const result = await testProvider(provider);
    return success({ ...result, settings: await readAiSettings() }, result.ok ? "Tes berhasil." : "Tes gagal.");
  });
}
