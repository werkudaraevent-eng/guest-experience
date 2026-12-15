import { z } from "zod";
import { advanceScreen } from "@/lib/server/tv/event-screens";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: the screen itself moves on (auto mode, or a video that plays once ended); only from the scene still live. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "screen-next", 600);
    const { from } = validate(z.object({ from: z.uuid() }), await readJson(request, 500));
    await advanceScreen((await params).slug, from);
    return success({ ok: true }, "OK");
  });
}
