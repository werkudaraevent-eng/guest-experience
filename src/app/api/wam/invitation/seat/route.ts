import { z } from "zod";
import { handle, success, validate } from "@/lib/server/http";
import { seatingFor } from "@/lib/server/pra-wam/invitation";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** GET ?session=<id>: the person's chair in the meeting room, once they answered "hadir". */
export async function GET(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    const { session } = validate(z.object({ session: z.string().uuid() }), Object.fromEntries(new URL(request.url).searchParams));
    return success(await seatingFor(member, session));
  });
}
