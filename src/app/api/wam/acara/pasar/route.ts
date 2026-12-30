import { pasarSaveSchema } from "@/lib/main-wam/pasar";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { pasarSheet, requirePasar, savePasar } from "@/lib/server/main-wam/pasar";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";

export const dynamic = "force-dynamic";

/** GET: my kelompok's worksheet; null for whoever has none. Not found while the spill is closed. */
export async function GET() {
  return handle(async () => {
    const context = await requireMainWamApi();
    await requirePasar(context);
    return success({ sheet: await pasarSheet(context) }, "Worksheet dimuat.");
  });
}

/** PUT {question, text, seen}: one answer for my kelompok; 409 when another member changed it since `seen`. */
export async function PUT(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    await requirePasar(context);
    checkOrigin(request);
    const input = validate(pasarSaveSchema, await readJson(request, 8_000));
    await limitPerson("pasar-simpan", context.viewer.id, 120);
    return success({ sheet: await savePasar(context, input, new Date()) }, "Jawaban tersimpan.");
  });
}
