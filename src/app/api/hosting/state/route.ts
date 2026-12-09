import { viewerOf } from "@/lib/server/hosting/access";
import { getOptions, listVisits } from "@/lib/server/hosting/visits";
import { handle, success } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** GET: who is signed in, whether they run Admin (HR/GA), every visit as they may read it, and the lists GA/HR keep. */
export async function GET() {
  return handle(async () => {
    const member = await requireApiMember();
    const viewer = await viewerOf(member);
    const [visits, options] = await Promise.all([listVisits(viewer), getOptions()]);
    return success({ me: { name: viewer.name, nickname: member.nickname ?? "", position: member.position ?? "", department: member.department ?? "", photo: member.photo, manager: viewer.manager }, visits, options }, "");
  });
}
