import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { adminActor } from "@/lib/server/main-wam/admin/common";
import { activateChoice, deactivateChoice } from "@/lib/server/main-wam/pilihan";
import { readMainWamSettings } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** Only showing and hiding: the rest (quota, closing, emptying) stays with the panitia in the app. */
const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("aktif"), notify: z.boolean().default(false) }),
  z.object({ action: z.literal("nonaktif") }),
], { message: "Perubahan tidak dikenali." });

/** PATCH {action}: "aktif" (the peserta see it; `notify` tells them too, `notified` says how many), "nonaktif" (hidden, the answers stay). */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) throw new ServiceError(404, "Pilihan tidak ditemukan.");
    const input = validate(patchSchema, await readJson(request, 1_000));
    const [{ employeeId }, settings] = await Promise.all([adminActor(), readMainWamSettings()]);
    const manager = { viewer: { id: employeeId }, settings };
    if (input.action === "nonaktif") return success({ result: await deactivateChoice(manager, id.data), notified: null }, "Disembunyikan dari peserta.");
    const { result, notified } = await activateChoice(manager, id.data, input.notify);
    const who = result.testing ? "penguji" : "peserta";
    return success({ result, notified }, !input.notify ? `Tampil untuk ${who}.`
      : notified ? `Tampil untuk ${who}. Notifikasi terkirim ke ${notified} orang.` : `Tampil untuk ${who}, tetapi notifikasinya belum terkirim. Kirim dari Hasil pilihan di aplikasi.`);
  });
}
