import { z } from "zod";
import { sceneInputSchema } from "@/lib/tv/event-screen";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { addScene } from "@/lib/server/tv/event-screens";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** POST: a new scene, last in the rundown; a video or picture gets where to send its file. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    return success(await addScene(id, validate(sceneInputSchema, await readJson(request, 4_000))), "OK");
  });
}
