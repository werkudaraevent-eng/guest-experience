import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { shareRoomNumbers } from "@/lib/server/main-wam/admin/rooms";

export const dynamic = "force-dynamic";
const schema = z.object({ shared: z.boolean() }).strict();

/** PUT {shared}: the room numbers go to participants at check-in, or are taken back. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { shared } = validate(schema, await readJson(request, 200));
    return success({ shared: await shareRoomNumbers(shared) }, shared ? "Nomor kamar dibagikan ke peserta." : "Nomor kamar disembunyikan dari peserta.");
  });
}
