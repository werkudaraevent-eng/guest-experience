import { VENUE_PHOTO_BYTES } from "@/lib/main-wam/admin/tempat";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { addVenuePhoto } from "@/lib/server/main-wam/admin/tempat";

export const dynamic = "force-dynamic";

/** POST form {file}: a photo for a venue; answers its key and size, which the venue then carries. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    if (Number(request.headers.get("content-length")) > VENUE_PHOTO_BYTES + 8192) throw new ServiceError(413, "Ukuran foto paling besar 4 MB.");
    const form = await request.formData().catch(() => { throw new ServiceError(400, "Unggahan tidak terbaca."); });
    const file = form.get("file");
    if (!(file instanceof File)) throw new ServiceError(400, "Pilih satu foto.");
    if (file.size > VENUE_PHOTO_BYTES) throw new ServiceError(413, "Ukuran foto paling besar 4 MB.");
    return success(await addVenuePhoto(new Uint8Array(await file.arrayBuffer())), "Foto terunggah. Simpan tempatnya supaya tampil.");
  });
}
