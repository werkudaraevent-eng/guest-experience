import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { praWamPath } from "@/lib/routes";
import { limitPerson } from "@/lib/server/main-wam/modul/rate";
import { pushPublicKey, sendPush } from "@/lib/server/pra-wam/push";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/**
 * POST: a test notification to the person's own phones, sent now, with how many it reached. Sent
 * as Pengumuman, which every choice and quiet hours let through, so the test always goes out. At
 * most 5 in 10 minutes per person (a test is a notification on every one of their phones).
 */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    if (!pushPublicKey()) throw new ServiceError(503, "Notifikasi HP belum disiapkan di server.");
    await limitPerson("push-tes", member.id, 5);
    const result = await sendPush([member.id], { title: "Tes notifikasi WAM", body: "Notifikasi di HP ini sudah jalan.", url: praWamPath.notifications, tag: "tes", kind: "tes" }, "pengumuman", new Date(), { ttl: 600, urgency: "high" });
    if (!result.phones) throw new ServiceError(404, "Belum ada HP yang aktif untuk akunmu. Aktifkan dulu di HP ini.");
    return success({ sent: result.sent, failed: result.failed, phones: result.phones }, result.sent ? `Tes terkirim ke ${result.sent} perangkat.` : "Tes gagal terkirim. Coba matikan lalu aktifkan lagi.");
  });
}
