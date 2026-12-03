import { z } from "zod";
import { treeSetupSchema } from "@/lib/pra-wam/tree-lighting";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { drawTree, revealTree, saveTreeSetup, treeAdminState } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";

/** PUT {sessionIds, spots, rules}: the setup of Christmas Tree Lighting (any admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await saveTreeSetup(validate(treeSetupSchema, await readJson(request, 20_000)));
    return success(await treeAdminState(), "Pengaturan disimpan.");
  });
}

const actionSchema = z.object({ action: z.enum(["acak", "buka", "tutup"]) });
const said = { acak: "Kelompok diacak. Lokasi masih tertutup.", buka: "Lokasi dibuka. HP dan TV berganti dalam beberapa detik.", tutup: "Lokasi ditutup lagi." } as const;

/** POST {action}: draw the groups ("acak"), open the spots ("buka") or close them again ("tutup"). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { action } = validate(actionSchema, await readJson(request, 1_000));
    if (action === "acak") await drawTree(); else await revealTree(action === "buka");
    return success(await treeAdminState(), said[action]);
  });
}
