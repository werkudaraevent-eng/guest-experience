import { z } from "zod";
import { AI_EFFORTS, AI_PROVIDERS } from "@/lib/ai/settings";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireSuperAdmin } from "@/lib/server/admin-session";
import { runProofTest, sampleProofTest, testContext } from "@/lib/server/ai/uji-bukti";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sample"), count: z.number().int().min(1).max(50), filter: z.enum(["semua", "kcal", "minutes", "steps"]) }),
  z.object({ action: z.literal("run"), id: z.string().uuid(), provider: z.enum(AI_PROVIDERS).optional(), effort: z.enum(AI_EFFORTS).optional() }),
]);

/**
 * Super admin only: Uji baca foto. { action: "sample" } picks checked activities to test; { action: "run", id }
 * reads one with the assistant and compares it with what was recorded. Nothing is written.
 */
export async function POST(request: Request) {
  return handle(async () => {
    await requireSuperAdmin();
    checkOrigin(request);
    const body = validate(schema, await readJson(request, 2_000));
    if (body.action === "sample") {
      const [items, context] = await Promise.all([sampleProofTest(body.count, body.filter), testContext()]);
      return success({ items, context }, items.length ? `${items.length} aktivitas dipilih.` : "Tidak ada aktivitas yang cocok untuk diuji.");
    }
    const run = await runProofTest(body.id, { only: body.provider, effort: body.effort });
    return success(run, run.ok ? "Selesai dibaca." : run.reason);
  });
}
