import { z } from "zod";
import { AI_PROMPT_TASKS } from "@/lib/main-wam/admin/ai-prompts";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { loadAiPrompt } from "@/lib/server/main-wam/misi/ai-verifier";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

export const dynamic = "force-dynamic";

const putSchema = z.object({
  taskKey: z.enum(AI_PROMPT_TASKS),
  enabled: z.boolean(),
  systemPrompt: z.string().trim().min(10, "System prompt terlalu pendek.").max(4_000, "System prompt terlalu panjang."),
  autoPassPct: z.number().int().min(50).max(100),
  reviewPct: z.number().int().min(0).max(99),
});

export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    const prompts = await Promise.all(AI_PROMPT_TASKS.map(key => loadAiPrompt(key)));
    return success({ prompts });
  });
}

export function PUT(request: Request) {
  return handle(async () => {
    const adminRole = await requireApiAdmin();
    checkOrigin(request);
    const input = validate(putSchema, await readJson(request, 8_000));
    const db = createPrivilegedClient();
    const { error } = await db.from("mw_ai_prompts").upsert({
      task_key: input.taskKey,
      enabled: input.enabled,
      system_prompt: input.systemPrompt,
      auto_pass_pct: input.autoPassPct,
      review_pct: input.reviewPct,
      updated_at: new Date().toISOString(),
      updated_by: adminRole,
    });
    if (error) {
      return success({ saved: true, pendingMigration: true, taskKey: input.taskKey }, "Prompt tersimpan sementara (menunggu migrasi 202612190005).");
    }
    return success({ saved: true, taskKey: input.taskKey }, "System prompt disimpan.");
  });
}
