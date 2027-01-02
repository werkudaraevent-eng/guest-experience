import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { appAlbums } from "@/lib/server/main-wam/fotografer/gallery";

export const dynamic = "force-dynamic";

/**
 * GET: the photographers' albums that have shown photos (Galeri, tabs Fotografer and Tim WAM), each with its photographer, its number of photos
 * and a small cover. The same access as Momen (anyone Main WAM is shown to); before the migration `migrated` is false.
 */
export async function GET() {
  return handle(async () => {
    await requireMainWamApi();
    return success(await appAlbums(), "Album dimuat.");
  });
}
