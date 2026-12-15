import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { confirmSceneFiles, deleteScene } from "@/lib/server/tv/event-screens";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** PUT: the scene's files are sent; it becomes ready. DELETE: the scene and its files. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string; sceneId: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id, sceneId } = await params;
    const { files } = validate(z.object({ files: z.array(z.object({ file: z.uuid(), token: z.string().min(10).max(200) })).min(1).max(30) }), await readJson(request, 20_000));
    return success(await confirmSceneFiles(validate(z.uuid(), id), validate(z.uuid(), sceneId), files), "Adegan siap.");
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
