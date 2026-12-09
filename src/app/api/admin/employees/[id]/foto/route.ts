import { z } from "zod";
import { birthdayPhotoBody } from "@/lib/employee-photo";
import { confirmBirthdayPhoto, readBirthdayPhoto, removeBirthdayPhoto, startBirthdayPhoto } from "@/lib/server/employee-photo";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

/** GET: the employee's birthday photo, for the preview in Ubah karyawan. */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    const image = await readBirthdayPhoto(validate(z.uuid(), (await params).id));
    if (!image) throw new ServiceError(404, "Belum ada foto.");
    return new Response(Buffer.from(image.bytes), {
      headers: { "Content-Type": image.type || "image/webp", "Content-Length": String(image.bytes.byteLength), "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
    });
  });
}

/** POST: `{ action: "start", size }` answers where to put the photo; `{ action: "confirm", key, size, cut }` keeps it. */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(z.uuid(), (await params).id);
    const body = validate(birthdayPhotoBody, await readJson(request, 2_000));
    if (body.action === "start") return success(await startBirthdayPhoto(id, body.size), "Siap diunggah.");
    await confirmBirthdayPhoto(id, body);
    return success({ photo: true, cut: body.cut }, "Foto ulang tahun tersimpan.");
  });
}

/** DELETE: take the photo off the employee. */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await removeBirthdayPhoto(validate(z.uuid(), (await params).id));
    return success({ photo: false }, "Foto ulang tahun dihapus.");
  });
}
