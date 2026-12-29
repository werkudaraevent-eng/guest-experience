import { requireApiAdmin } from "@/lib/server/admin-session";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { addMealPhoto, MEAL_PHOTO_MAX_BYTES } from "@/lib/server/main-wam/makan";

export const dynamic = "force-dynamic";

/** POST form {file}: a photo for a dish; answers its address, which the menu then carries. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    if (Number(request.headers.get("content-length")) > MEAL_PHOTO_MAX_BYTES + 8192) throw new ServiceError(413, "Ukuran foto paling besar 4 MB.");
    const form = await request.formData().catch(() => { throw new ServiceError(400, "Unggahan tidak terbaca."); });
    const file = form.get("file");
    if (!(file instanceof File)) throw new ServiceError(400, "Pilih satu foto.");
    return success(await addMealPhoto(new Uint8Array(await file.arrayBuffer())), "Foto terunggah. Simpan menunya supaya tampil.");
  });
}
