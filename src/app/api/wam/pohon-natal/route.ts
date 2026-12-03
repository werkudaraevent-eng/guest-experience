import { handle, success } from "@/lib/server/http";
import { myTree } from "@/lib/server/pra-wam/tree-lighting";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** GET: this person's Christmas Tree Lighting (their symbol; once open, their spot and group). Null when not in the draw. */
export async function GET() {
  return handle(async () => {
    const member = await requireApiMember();
    return success(await myTree(member), "Siap.");
  });
}
