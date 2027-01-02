import { labSwitchSchema } from "@/lib/main-wam/ai-lab";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { switchLab } from "@/lib/server/main-wam/ai-lab";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { labControl } from "@/lib/server/main-wam/panitia/ai-lab";

export const dynamic = "force-dynamic";

/** GET: the files of every kelompok, when uploads are open and the jury's vote (who runs the event; anyone else: 404). */
export async function GET() {
  return handle(async () => {
    await requireActionApi("lapangan");
    return success(await labControl(new Date()), "");
  });
}

/** POST {now: "buka" | "tutup"}: uploads open or close at once. The hours themselves are set in Admin. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireActionApi("lapangan");
    checkOrigin(request);
    const { now: wanted } = validate(labSwitchSchema, await readJson(request, 200));
    const now = new Date();
    const { message } = await switchLab(wanted, now);
    return success(await labControl(now), message);
  });
}
