import { z } from "zod";
import { tvVideoStartSchema } from "@/lib/pra-wam/tv";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { confirmWallVideo, removeWallVideo, startWallVideo } from "@/lib/server/up/albums";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const confirmSchema = tvVideoStartSchema.extend({ key: z.string().min(1).max(300), token: z.string().min(1).max(200) });

/**
 * The Wishing Wall's video (11 Dec 2026). POST: where to send the file (straight to storage). PUT: the file is there, it
 * becomes the wall's video. DELETE: take it away.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    return success(await startWallVideo(id, validate(tvVideoStartSchema, await readJson(request, 2_000))), "OK");
  });
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    return success(await confirmWallVideo(id, validate(confirmSchema, await readJson(request, 4_000))), "Video tersimpan.");
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    return success(await removeWallVideo(validate(z.uuid(), (await params).id)), "Video dihapus.");
  });
}
