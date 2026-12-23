import { z } from "zod";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireModuleApi } from "@/lib/server/main-wam/gate";
import { loadNavigatorCarbon, requireNavigator, saveForParticipant } from "@/lib/server/main-wam/navigator/carbon";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  employeeId: z.string().trim().min(1, "Pilih peserta dulu.").max(64, "Peserta tidak dikenali."),
  answer: z.unknown(),
});

/** GET: the participants who have not filled Jejak karbon, and how many have. Navigator WAM only (403); module Jejak karbon on. */
export async function GET() {
  return handle(async () => {
    const context = requireNavigator(await requireModuleApi("karbon"));
    return success(await loadNavigatorCarbon(context, new Date()), "Data dimuat.");
  });
}

/** POST {employeeId, answer}: fills Jejak karbon for a participant who has none (409 when they have one). Navigator WAM only. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = requireNavigator(await requireModuleApi("karbon"));
    checkOrigin(request);
    const { employeeId, answer } = validate(bodySchema, await readJson(request, 4_000));
    const saved = await saveForParticipant(context, employeeId, answer, new Date());
    return success(saved, "Jejak karbon peserta disimpan.");
  });
}
