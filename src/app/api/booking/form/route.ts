import { z } from "zod";
import { roomFormData } from "@/lib/server/booking/form";
import { handle, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

const asked = z.object({ date: z.iso.date().optional(), room: z.uuid().optional(), edit: z.uuid().optional() });

/** GET ?date=&room= (a new booking) or ?edit= (one to change): everything the booking form starts with. */
export async function GET(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    return success(await roomFormData(member, validate(asked, Object.fromEntries(new URL(request.url).searchParams))));
  });
}
