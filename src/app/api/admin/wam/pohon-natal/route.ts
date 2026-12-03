import { z } from "zod";
import { treeSetupSchema } from "@/lib/pra-wam/tree-lighting";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { drawTree, revealTree, saveTreeSetup, setTreeShowCount, treeAdminState } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";

/** GET: the admin state again (the "Sudah memutar" column follows the spins during the event). */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await treeAdminState(), "Siap.");
  });
}

/** PUT {sessionIds, spots, rules}: the setup of Christmas Tree Lighting (any admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await saveTreeSetup(validate(treeSetupSchema, await readJson(request, 20_000)));
    return success(await treeAdminState(), "Pengaturan disimpan.");
  });
}

const actionSchema = z.object({ action: z.enum(["acak", "buka", "tutup", "hitung", "tanpa-hitung"]) });
const said = {
  acak: "Kelompok diacak. Lokasi masih tertutup.",
  buka: "Selesai memutar. TV menampilkan lokasi dan orang yang sudah memutar dalam beberapa detik.",
  tutup: "Pengumuman ditutup lagi.",
  hitung: "TV menampilkan jumlah yang sudah memutar.",
  "tanpa-hitung": "TV tidak menampilkan jumlah.",
} as const;

/**
 * POST {action}: draw the groups ("acak"), announce ("buka", the "Selesai memutar" button) or close
 * the announcement ("tutup"), show or hide the spin count on the TV ("hitung", "tanpa-hitung").
 */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { action } = validate(actionSchema, await readJson(request, 1_000));
    if (action === "acak") await drawTree();
    else if (action === "hitung" || action === "tanpa-hitung") await setTreeShowCount(action === "hitung");
    else await revealTree(action === "buka");
    return success(await treeAdminState(), said[action]);
  });
}
