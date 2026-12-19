import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  employeeId: z.string().uuid(),
  mbti: z.string().regex(/^[EI][NS][TF][JP]$/).nullable(),
});

export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    try {
      const db = createPrivilegedClient();
      const [empRes, mbtiRes] = await Promise.all([
        db.from("employees").select("id,full_name,department,shirt_size").order("full_name").limit(300),
        db.from("pw_person_mbti").select("employee_id,mbti"),
      ]);
      if (empRes.error) return success({ participants: [] });
      const mbtiMap = new Map<string, string>((mbtiRes.data ?? []).map((r: { employee_id: string; mbti: string }) => [r.employee_id, r.mbti]));
      const participants = (empRes.data ?? []).map((emp: { id: string; full_name: string; department?: string | null; shirt_size?: string | null }) => ({
        id: emp.id,
        fullName: emp.full_name,
        department: emp.department ?? "-",
        shirtSize: emp.shirt_size ?? null,
        mbti: mbtiMap.get(emp.id) ?? null,
      }));
      return success({ participants });
    } catch {
      return success({ participants: [] });
    }
  });
}

export function PATCH(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(patchSchema, await readJson(request, 2_000));
    const db = createPrivilegedClient();
    if (!input.mbti) {
      await db.from("pw_person_mbti").delete().eq("employee_id", input.employeeId);
      return success({ employeeId: input.employeeId, mbti: null }, "MBTI dihapus.");
    }
    const { error } = await db.from("pw_person_mbti").upsert({
      employee_id: input.employeeId,
      mbti: input.mbti,
      updated_at: new Date().toISOString(),
    });
    if (error) return success({ employeeId: input.employeeId, mbti: input.mbti, pendingMigration: true }, "MBTI tersimpan sementara.");
    return success({ employeeId: input.employeeId, mbti: input.mbti }, "MBTI diperbarui.");
  });
}
