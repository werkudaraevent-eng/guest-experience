import { z } from "zod";
import { INSTAN_GAP_MAX } from "@/lib/main-wam/momen/filters";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { saveInstanGap } from "@/lib/server/main-wam/momen/instan";

export const dynamic = "force-dynamic";

const input = z.object({ minutes: z.number().int().min(0).max(INSTAN_GAP_MAX) }).strict();

/** POST {minutes}: the pause between two Instan of one person. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { minutes } = validate(input, await readJson(request, 200));
    return success({ minutes: await saveInstanGap(minutes) }, "Jeda Instan tersimpan.");
  });
}
