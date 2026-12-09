import { aiProviderInfo, aiSettingsPutSchema, providerName } from "@/lib/ai/settings";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireSuperAdmin } from "@/lib/server/admin-session";
import { readAiSettings, saveAiOrder, saveAiProvider } from "@/lib/server/ai/store";

export const dynamic = "force-dynamic";

/** Super admin only: every AI provider as the page sees it (never a key). */
export async function GET() {
  return handle(async () => {
    await requireSuperAdmin();
    return success(await readAiSettings(), "Pengaturan Asisten AI dimuat.");
  });
}

/** Super admin only: one provider's change ({ provider, key?, clearKey?, model?, effort?, enabled?, baseUrl?, label? }) or the new { order }. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireSuperAdmin();
    checkOrigin(request);
    const body = validate(aiSettingsPutSchema, await readJson(request, 8_000));
    if ("order" in body) return success(await saveAiOrder(body.order), "Urutan penyedia disimpan.");
    const settings = await saveAiProvider(body);
    const view = settings.providers.find(item => item.provider === body.provider)!;
    const name = providerName(view) || aiProviderInfo[body.provider].name;
    const message = body.clearKey ? `Kunci ${name} dihapus.`
      : body.enabled !== undefined && Object.keys(body).length === 2 ? `${name} ${body.enabled ? "dinyalakan" : "dimatikan"}.`
      : `Pengaturan ${name} disimpan.`;
    return success(settings, message);
  });
}
