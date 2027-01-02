import { labHoursSchema, labSwitchSchema } from "@/lib/main-wam/ai-lab";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { labBoard, setLabHours, switchLab } from "@/lib/server/main-wam/ai-lab";

export const dynamic = "force-dynamic";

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
    const { board, message } = await switchLab(validate(labSwitchSchema, body).now, now);
    return success(board, message);
  });
}
