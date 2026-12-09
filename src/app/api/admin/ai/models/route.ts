import { aiTestSchema } from "@/lib/ai/settings";
import { handle, success, validate } from "@/lib/server/http";
import { requireSuperAdmin } from "@/lib/server/admin-session";
import { listModels } from "@/lib/server/ai/providers";
import { credentialsOf } from "@/lib/server/ai/store";

export const dynamic = "force-dynamic";

/** Super admin only: the models one provider's saved key can use. */
export async function GET(request: Request) {
  return handle(async () => {
    await requireSuperAdmin();
    const { provider } = validate(aiTestSchema, { provider: new URL(request.url).searchParams.get("provider") });
    const models = await listModels(await credentialsOf(provider));
    return success({ models }, models.length ? `${models.length} model dimuat.` : "Penyedia tidak memberi daftar model. Ketik nama modelnya.");
  });
}
