import { tvItemBulkSchema } from "@/lib/pra-wam/tv";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { bulkItems, tvAdmin } from "@/lib/server/pra-wam/tv";

export const dynamic = "force-dynamic";

const said = { hapus: "dihapus", sembunyikan: "disembunyikan", tayangkan: "ditayangkan lagi" } as const;

/** POST {action, ids}: several rows of the playlist hidden, shown again, or deleted at once (any admin). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { action, ids } = validate(tvItemBulkSchema, await readJson(request, 16_000));
    const done = await bulkItems(action, ids);
    return success(await tvAdmin(), `${done} tayangan ${said[action]}.`);
  });
}
