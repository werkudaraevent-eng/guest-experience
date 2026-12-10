import { z } from "zod";
import { beoDocumentOf, beoFileName } from "@/lib/hosting/beo";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { adminViewer } from "@/lib/server/hosting/admin";
import { wib } from "@/lib/server/hosting/map";
import { getOptions, visitForBeo } from "@/lib/server/hosting/visits";
import { beoPdf } from "@/lib/server/beo-pdf";
import { enforceRateLimit, handle, validate } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");

/** GET: the BEO of any visit as a PDF, from Admin Hosting (the "hosting" grant or the super admin). */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    await enforceRateLimit(request, "hosting-beo-admin", 60);
    const [visit, { meals }] = await Promise.all([visitForBeo(await adminViewer(), validate(idSchema, (await context.params).id)), getOptions()]);
    const made = wib(new Date().toISOString());
    const bytes = await beoPdf(beoDocumentOf(visit, `${made.slice(8, 10)}-${made.slice(5, 7)}-${made.slice(0, 4)} ${made.slice(11, 16)} WIB`, meals));
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${beoFileName(visit, "pdf")}"`, "Cache-Control": "no-store" },
    });
  });
}
