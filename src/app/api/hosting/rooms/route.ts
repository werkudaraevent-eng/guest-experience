import { roomsQuerySchema } from "@/lib/hosting/schemas";
import { roomsFor } from "@/lib/server/hosting/rooms";
import { handle, success, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/**
 * GET ?date=&time=&end=: the office rooms of the floor plan, and with a date and a start time the
 * bookings that hold a room during those hours (10 Dec 2026). For anyone signed in, as Book shows them.
 */
export async function GET(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    const params = new URL(request.url).searchParams;
    const query = validate(roomsQuerySchema, { date: params.get("date") || undefined, time: params.get("time") || undefined, end: params.get("end") ?? "" });
    return success(await roomsFor(member, query), "");
  });
}
