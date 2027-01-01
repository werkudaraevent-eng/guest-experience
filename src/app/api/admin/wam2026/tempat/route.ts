import { newVenueSchema } from "@/lib/main-wam/admin/tempat";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { addVenue } from "@/lib/server/main-wam/admin/tempat";

export const dynamic = "force-dynamic";

/** POST {venue}: a new venue; participants see it only when it is saved with `published`. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { venue } = validate(newVenueSchema, await readJson(request, 300_000));
    return success(await addVenue(venue), venue.published ? `${venue.name} ditambahkan dan tampil ke peserta.` : `${venue.name} ditambahkan, masih tersembunyi. Tekan Ubah untuk menampilkannya.`);
  });
}
