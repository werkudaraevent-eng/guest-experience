import { settingsInputSchema } from "@/lib/main-wam/settings";
import { mainWamModeLabels } from "@/lib/main-wam/types";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { saveMainWamSettings } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";

/** PUT {mode?, modules?, moduleConfig?, theme?}: Admin WAM 2026 → Pengaturan (any Admin WAM 2026 admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(settingsInputSchema, await readJson(request, 10_000));
    const settings = await saveMainWamSettings(input);
    const replacePraWam = input.moduleConfig?.replacePraWam;
    const demo = input.moduleConfig?.demo;
    const message = replacePraWam !== undefined
      ? replacePraWam
        ? "WAM 2026 sekarang aktif menggantikan Pra WAM di /wam."
        : "Pra WAM kembali aktif di /wam; WAM 2026 berada di /wam2026."
      : input.mode
        ? `Mode acara: ${mainWamModeLabels[settings.mode]}.`
        : demo === undefined
          ? "Pengaturan WAM 2026 tersimpan."
          : demo ? "Mode demo menyala. Matikan sebelum acara." : "Mode demo mati.";
    return success(settings, message);
  });
}
