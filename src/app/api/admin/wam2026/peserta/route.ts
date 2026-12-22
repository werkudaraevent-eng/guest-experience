import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { loadAdminParticipants } from "@/lib/server/main-wam/admin-participants";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  employeeId: z.string().uuid(),
  mbti: z.string().regex(/^[EI][NS][TF][JP]$/).nullable(),
});

export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success({ participants: await loadAdminParticipants() });
  });
}

export function PATCH(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(patchSchema, await readJson(request, 2_000));
    const db = createPrivilegedClient();
    if (!input.mbti) {
      const { error } = await db.from("pw_person_mbti").delete().eq("employee_id", input.employeeId);
      if (error) throw error;
      return success({ employeeId: input.employeeId, mbti: null }, "MBTI dihapus.");
    }
    const { error } = await db.from("pw_person_mbti").upsert({
      employee_id: input.employeeId,
      mbti: input.mbti,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return success({ employeeId: input.employeeId, mbti: input.mbti }, "MBTI diperbarui.");
  });
}
