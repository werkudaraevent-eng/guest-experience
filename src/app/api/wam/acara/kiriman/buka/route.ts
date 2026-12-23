import { z } from "zod";
import { SPECIAL_KINDS } from "@/lib/main-wam/kiriman";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { markSpecialOpened } from "@/lib/server/main-wam/kiriman";

export const dynamic = "force-dynamic";

const schema = z.object({ kind: z.enum(SPECIAL_KINDS) });

/** POST {kind}: the person opened a Kiriman spesial (the envelope, or Wrapped); its Beranda card goes. */
export function POST(request: Request) {
  return handle(async () => {
    const { viewer } = await requireMainWamApi();
    checkOrigin(request);
    const { kind } = validate(schema, await readJson(request, 200));
    await markSpecialOpened(kind, viewer.id);
    return success({ ok: true }, "");
  });
}
