import { z } from "zod";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { myTree, recordSpin } from "@/lib/server/pra-wam/tree-lighting";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** GET: this person's Christmas Tree Lighting (their symbol; once open, their spot and group). Null when not in the draw. */
export async function GET() {
  return handle(async () => {
    const member = await requireApiMember();
    return success(await myTree(member), "Siap.");
  });
}

const spinSchema = z.object({ action: z.literal("putar") });

/** POST {action: "putar"}: the wheel stopped; recorded once per draw so the TV can count and show this person. */
export async function POST(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    checkOrigin(request);
    validate(spinSchema, await readJson(request, 200));
    await recordSpin(member);
    return success(null, "Tercatat.");
  });
}
