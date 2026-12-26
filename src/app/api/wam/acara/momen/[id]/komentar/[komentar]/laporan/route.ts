import { z } from "zod";
import { commentReportSchema } from "@/lib/main-wam/momen/filters";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { reportComment } from "@/lib/server/main-wam/momen/feed";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string; komentar: string }> };

/** POST {reason}: Laporkan komentar. It goes to panitia's Moderasi Momen; ten reports per person per 10 minutes. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const { viewer } = await requireMainWamApi();
    checkOrigin(request);
    const { id, komentar } = await params;
    const photoId = validate(z.uuid(), id), commentId = validate(z.uuid(), komentar);
    const input = validate(commentReportSchema, await readJson(request, 1_000));
    await reportComment(viewer, photoId, commentId, input);
    return success({ id: commentId }, "Laporan terkirim. Terima kasih.");
  });
}
