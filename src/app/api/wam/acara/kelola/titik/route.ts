import { gatherActionSchema } from "@/lib/main-wam/titik";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { changeGather, gatherBoard } from "@/lib/server/main-wam/titik";

export const dynamic = "force-dynamic";

const asked = (request: Request) => new URL(request.url).searchParams.get("kumpul") ?? undefined;

/** GET ?kumpul: the open titik kumpul (or that one) and who is there (Panitia WAM). */
export async function GET(request: Request) {
  return handle(async () => success(await gatherBoard(await requireActionApi("kelola"), asked(request))));
}

/** POST {action, …}: save or remove a place, turn it on, finish it, or record someone by hand → the board again. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireActionApi("kelola");
    checkOrigin(request);
    const input = validate(gatherActionSchema, await readJson(request, 2_000));
    await limitPerPerson("titik-panitia", context.viewer.id, 200);
    const message = await changeGather(context, input);
    return success(await gatherBoard(context, asked(request)), message);
  });
}
