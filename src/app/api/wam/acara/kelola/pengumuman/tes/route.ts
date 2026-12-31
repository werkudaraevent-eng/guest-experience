import { announceTextSchema } from "@/lib/main-wam/panitia/schemas";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { sendAnnouncementTest } from "@/lib/server/main-wam/panitia/announce";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** POST {title, body}: "Kirim tes ke saya": the announcement as a push to the panitia's own phones only; at most 5 in 10 minutes. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    await limitPerPerson("pengumuman-tes", context.viewer.id, 5);
    const result = await sendAnnouncementTest(context, validate(announceTextSchema, await readJson(request, 3_000)));
    return success(result, result.sent ? `Tes terkirim ke ${result.sent} perangkat.` : "Tes gagal terkirim. Coba matikan lalu aktifkan lagi notifikasi di HP ini.");
  });
}
