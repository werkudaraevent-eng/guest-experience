import { z } from "zod";
import { treeSetupSchema } from "@/lib/pra-wam/tree-lighting";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { drawTree, endDemo, resetTree, revealTree, saveTreeSetup, setTreeShowCount, startDemo, treeAdminState } from "@/lib/server/pra-wam/tree-lighting";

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

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["acak", "buka", "tutup", "hitung", "tanpa-hitung", "kosongkan", "kembalikan"]) }),
  z.object({ action: z.literal("demo"), ids: z.array(z.string().min(1).max(64)).min(1, "Pilih orang untuk demo dulu.").max(20, "Demo paling banyak 20 orang.") }),
]);
const said = {
  acak: "Kelompok diacak. Lokasi masih tertutup.",
  buka: "Selesai memutar. TV menampilkan lokasi dan orang yang sudah memutar dalam beberapa detik.",
  tutup: "Pengumuman ditutup lagi.",
  hitung: "TV menampilkan jumlah yang sudah memutar.",
  "tanpa-hitung": "TV tidak menampilkan jumlah.",
  demo: "Demo dimulai. Hanya orang yang dipilih yang melihat roda.",
  kembalikan: "Demo selesai. Semuanya kembali seperti sebelum demo.",
  kosongkan: "Hasil dikosongkan. Tidak ada yang melihat roda sampai diacak lagi.",
} as const;

/**
 * POST {action}: draw the groups ("acak"), announce ("buka", the "Selesai memutar" button) or close
 * the announcement ("tutup"), show or hide the spin count on the TV ("hitung", "tanpa-hitung"),
 * start a demo over a few chosen people ("demo", with `ids`) and put everything back afterwards
 * ("kembalikan"), or empty the results ("kosongkan").
 */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const body = validate(actionSchema, await readJson(request, 4_000));
    const { action } = body;
    if (body.action === "demo") await startDemo(body.ids);
    else if (action === "kembalikan") await endDemo();
    else if (action === "kosongkan") await resetTree();
    else if (action === "acak") await drawTree();
    else if (action === "hitung" || action === "tanpa-hitung") await setTreeShowCount(action === "hitung");
    else await revealTree(action === "buka");
    return success(await treeAdminState(), said[action]);
  });
}
