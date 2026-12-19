import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const putSchema = z.object({
  section: z.enum(["moderation", "comment_moderation", "ranking", "wrapped", "intern_tasks"]),
  data: z.unknown(),
});

export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success({ ok: true });
  });
}

export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(putSchema, await readJson(request, 64_000));
    return success({ saved: true, section: input.section }, "Perubahan disimpan.");
  });
}
