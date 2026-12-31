import { z } from "zod";
import { commentBodySchema, COMMENTS_PER_10_MINUTES, COMMENTS_TOO_OFTEN } from "@/lib/main-wam/momen/filters";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { addPhotoComment, personLimit, photoComments } from "@/lib/server/main-wam/momen/feed";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: daftar komentar postingan Momen yang dapat dilihat. */
export function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { viewer } = await requireMainWamApi();
    const id = validate(z.uuid(), (await params).id);
    return success(await photoComments(viewer, id));
  });
}

/** POST {body, parentId?}: kirim komentar baru pada postingan Momen. */
export function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const { viewer } = await requireMainWamApi();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    const input = validate(commentBodySchema, await readJson(request, 4_000));
    await personLimit("mw-foto-komentar", viewer.id, COMMENTS_PER_10_MINUTES, 600, COMMENTS_TOO_OFTEN);
    return success(await addPhotoComment(viewer, id, input), "Komentar terkirim.");
  });
}
