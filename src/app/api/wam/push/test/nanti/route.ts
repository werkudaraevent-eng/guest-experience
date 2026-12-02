import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { praWamPath } from "@/lib/routes";
import { limitPerson } from "@/lib/server/main-wam/modul/rate";
import { peopleWithPhone, pushPublicKey, scheduleDelayedPush } from "@/lib/server/pra-wam/push";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** Seconds between the tap and the push: long enough to close the app and lock the screen. */
const TEST_DELAY_SECONDS = 15;

/**
 * POST: "Tes dengan aplikasi ditutup". Answers at once; ±15 seconds later (after the response, the
 * connection is not held) one test notification goes to the person's own phones, so they can close the
 * app, lock the screen, and see that it arrives anyway. At most 3 in 10 minutes per person.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    if (!pushPublicKey()) throw new ServiceError(503, "Notifikasi HP belum disiapkan di server.");
    await limitPerson("push-tes-tutup", member.id, 3);
    if (!(await peopleWithPhone([member.id])).has(member.id)) throw new ServiceError(404, "Belum ada HP yang aktif untuk akunmu. Aktifkan dulu di HP ini.");
    await scheduleDelayedPush([member.id], { title: "Tes notifikasi WAM", body: "Muncul walau aplikasi tertutup. Berhasil!", url: praWamPath.notifications, tag: "tes-tutup", kind: "tes" }, "pengumuman", TEST_DELAY_SECONDS * 1000, { ttl: 300, urgency: "high" });
    return success({ delay: TEST_DELAY_SECONDS }, `Tes dikirim dalam ${TEST_DELAY_SECONDS} detik. Tutup aplikasinya sekarang.`);
  });
}
