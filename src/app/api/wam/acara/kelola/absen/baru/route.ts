import { adhocSchema } from "@/lib/main-wam/panitia/face-tablet";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { startAdhoc } from "@/lib/server/main-wam/absen-dadakan";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor, limitPerPerson } from "@/lib/server/main-wam/panitia/common";
import { tabletSession } from "@/lib/server/main-wam/panitia/face-tablet";

export const dynamic = "force-dynamic";

/** POST {title, hours}: an absen dadakan that opens now and closes after `hours`. Panitia only, with module Absen on. */
export async function POST(request: Request) {
  return handle(async () => {
    const gate = apiOnlyFor(await requireMainWamApi(), "kelola", "absen");
    checkOrigin(request);
    await limitPerPerson("absen-baru", gate.viewer.id, 30);
    const input = validate(adhocSchema, await readJson(request, 2_000));
    return success(tabletSession(await startAdhoc(input), true), "Absen dibuka.");
  });
}
