import { z } from "zod";
import { handle, success, validate } from "@/lib/server/http";
import { requireModuleApi } from "@/lib/server/main-wam/gate";
import { mosaicPhotoDetail } from "@/lib/server/main-wam/momen/mosaic-items";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: who sent a Mozaik photo that is not a Momen photo (a game's, a photographer's), what it is of, and when. 404 once it may not be shown. */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    const { viewer } = await requireModuleApi("mozaik");
    return success(await mosaicPhotoDetail(viewer, validate(z.uuid(), (await params).id)));
  });
}
