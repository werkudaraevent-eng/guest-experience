import { z } from "zod";
import { handle, validate } from "@/lib/server/http";
import { invitationFile } from "@/lib/server/pra-wam/invitation";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** GET ?session=<id>: the calendar file of the person's own invitation, once they answered "hadir". */
export async function GET(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    const { session } = validate(z.object({ session: z.string().uuid() }), Object.fromEntries(new URL(request.url).searchParams));
    const file = await invitationFile(member, session);
    return new Response(file.body, { headers: {
      "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${file.name}"`, "cache-control": "private, no-store",
    } });
  });
}
