import { z } from "zod";
import { labCloseNow, labHoursSchema, labOpenNow } from "@/lib/main-wam/ai-lab";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { labBoard, setLabHours } from "@/lib/server/main-wam/ai-lab";

export const dynamic = "force-dynamic";

const nowSchema = z.object({ now: z.enum(["buka", "tutup"]) });

/** GET: the files of every kelompok and when uploads are open. */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await labBoard(new Date()), "File dimuat.");
  });
}

/** PATCH {open, close} (close null: until closed by hand), or {now: "buka" | "tutup"}; answers the board. */
export async function PATCH(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const body = await readJson(request, 500);
    const now = new Date();
    if (!body || typeof body !== "object" || !("now" in body)) return success(await setLabHours(validate(labHoursSchema, body), now), "Jam unggah tersimpan.");
    const { now: wanted } = validate(nowSchema, body);
    const { hours } = await labBoard(now);
    return wanted === "buka"
      ? success(await setLabHours(labOpenNow(hours, now), now), "Unggah dibuka sekarang.")
      : success(await setLabHours(labCloseNow(hours, now), now), "Unggah ditutup. File yang sudah masuk tetap tersimpan.");
  });
}
