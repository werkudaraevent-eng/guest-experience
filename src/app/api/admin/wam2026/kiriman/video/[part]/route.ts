import { WRAPPED_VIDEO_PARTS, type WrappedVideoPart } from "@/lib/main-wam/wrapped";
import { ServiceError } from "@/lib/server/config";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { removeWrappedVideo } from "@/lib/server/main-wam/wrapped";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ part: string }> };

/** DELETE: remove the closing video (with its cover), or only the cover. */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { part } = await params;
    if (!(WRAPPED_VIDEO_PARTS as readonly string[]).includes(part)) throw new ServiceError(404, "Berkas tidak dikenal.");
    return success(await removeWrappedVideo(part as WrappedVideoPart), part === "video" ? "Video penutup dihapus." : "Gambar sampul dihapus.");
  });
}
