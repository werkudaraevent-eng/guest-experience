import { z } from "zod";
import { beoDocumentOf, beoFileName } from "@/lib/hosting/beo";
import { viewerOf } from "@/lib/server/hosting/access";
import { getOptions, visitForBeo } from "@/lib/server/hosting/visits";
import { beoPdf } from "@/lib/server/beo-pdf";
import { enforceRateLimit, handle, validate } from "@/lib/server/http";
import { requireApiMember } from "@/lib/server/pra-wam/session";
import { wib } from "@/lib/server/hosting/map";

export const dynamic = "force-dynamic";
const idSchema = z.uuid("Kunjungan tidak dikenal.");

/** GET: the BEO of a visit as a PDF, for its owner and HR/GA (the same sheet Journey Admin makes for an event). */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const member = await requireApiMember();
    await enforceRateLimit(request, "hosting-beo", 60);
    const [visit, { meals }] = await Promise.all([visitForBeo(await viewerOf(member), validate(idSchema, (await context.params).id)), getOptions()]);
    const made = wib(new Date().toISOString());
    const bytes = await beoPdf(beoDocumentOf(visit, `${made.slice(8, 10)}-${made.slice(5, 7)}-${made.slice(0, 4)} ${made.slice(11, 16)} WIB`, meals));
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${beoFileName(visit, "pdf")}"`, "Cache-Control": "no-store" },
    });
  });
}
