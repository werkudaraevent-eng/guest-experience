import { venueInputSchema } from "@/lib/main-wam/admin/tempat";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { saveVenue } from "@/lib/server/main-wam/admin/tempat";

export const dynamic = "force-dynamic";

/** PUT {version, venue}: one venue as participants read it, and whether it shows. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id } = await params;
    if (!/^[a-z0-9-]{2,60}$/.test(id)) throw new ServiceError(404, "Tempat tidak ditemukan.");
    const input = validate(venueInputSchema, await readJson(request, 300_000));
    return success(await saveVenue(id, input), input.venue.published ? `${input.venue.name} tersimpan. Peserta melihatnya saat membuka layarnya lagi.` : `${input.venue.name} tersimpan dan disembunyikan dari peserta.`);
  });
}
