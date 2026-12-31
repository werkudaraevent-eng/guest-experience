import { z } from "zod";
import { parsePhotoKey } from "@/lib/main-wam/admin/pemantau";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle, success, validate } from "@/lib/server/http";
import { pemantauPhotos } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";
const keys = z.array(z.string().refine(key => parsePhotoKey(key) !== null, "Foto tidak dikenali.")).max(60, "Terlalu banyak foto sekaligus.");

/** GET ?item=foto:<id>&item=…: the small pictures of the rows on screen, as short-lived addresses. */
export function GET(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    return success(await pemantauPhotos(validate(keys, new URL(request.url).searchParams.getAll("item")), "kecil"));
  });
}
