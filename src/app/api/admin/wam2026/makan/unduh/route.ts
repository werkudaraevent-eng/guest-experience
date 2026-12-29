import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle } from "@/lib/server/http";
import { mealsCsv } from "@/lib/server/main-wam/makan";
import { readMainWamSettingsNow } from "@/lib/server/main-wam/settings";
import { sameOriginRead } from "@/lib/server/pra-wam/hr-lock";

export const dynamic = "force-dynamic";

/** GET: one row per peserta with their three meals, as a .csv (for the restaurants). */
export async function GET(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    sameOriginRead(request);
    const file = await mealsCsv(await readMainWamSettingsNow(), new Date());
    return new Response(file.csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file.filename}"`, "Cache-Control": "no-store" },
    });
  });
}
