import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { confirmSceneFile, deleteScene } from "@/lib/server/tv/event-screens";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** PUT: the scene's file is sent; it becomes ready. DELETE: the scene and its file. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string; sceneId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, sceneId } = await params;
    const { token } = validate(z.object({ token: z.string().min(10).max(200) }), await readJson(request, 1_000));
    return success(await confirmSceneFile(validate(z.uuid(), id), validate(z.uuid(), sceneId), token), "Adegan siap.");
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; sceneId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, sceneId } = await params;
    return success(await deleteScene(validate(z.uuid(), id), validate(z.uuid(), sceneId)), "Adegan dihapus.");
  });
}
