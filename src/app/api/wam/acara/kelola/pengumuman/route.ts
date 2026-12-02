import { announceSchema } from "@/lib/main-wam/panitia/schemas";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { listSent, sendAnnouncement } from "@/lib/server/main-wam/panitia/announce";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";

export const dynamic = "force-dynamic";

/** GET: the announcements panitia sent lately, with who sent them (K06). */
export async function GET() {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    return success(await listSent(context.viewer), "Pengumuman dimuat.");
  });
}

/** POST {title, body, audience, pinnedUntil}: Kirim pengumuman now (panitia); answers how many got it and what reached the phones. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    await limitPerPerson("pengumuman", context.viewer.id, 10);
    // 100 KB: "Pilih orang" carries one id per person (up to ANNOUNCE_PEOPLE_MAX).
    const answer = await sendAnnouncement(context, validate(announceSchema, await readJson(request, 100_000)));
    return success(answer, `Terkirim ke ${answer.count} orang.`);
  });
}
