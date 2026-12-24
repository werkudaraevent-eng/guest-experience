import { NextResponse } from "next/server";
import { teamPhotoAdminPatchSchema, teamPhotoConfirmSchema } from "@/lib/main-wam/kelompok-foto";
import { isId } from "@/lib/main-wam/admin/requests";
import { ServiceError } from "@/lib/server/config";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { adminActor } from "@/lib/server/main-wam/admin/common";
import { adminRemoveTeamPhoto, adminResetTeamPhotoCount, adminSetTeamPhoto, adminTeamPhotos, teamPhotoAddress } from "@/lib/server/main-wam/kelompok-foto";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };

async function groupId(params: Params["params"]): Promise<string> {
  const { id } = await params;
  if (!isId(id)) throw new ServiceError(404, "Kelompok tidak ditemukan.");
  return id;
}

/** Every answer is the photos of all kelompok again, so the page shows what is saved. */
const photos = async () => ({ photos: (await adminTeamPhotos()) ?? {} });

/** GET: the kelompok's photo for the admin (a short-lived signed address of the private storage). */
export async function GET(_request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    const url = await teamPhotoAddress(await groupId(params));
    if (!url) throw new ServiceError(404, "Foto tidak ditemukan.");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
  });
}

/** PUT {key, token, size}: the uploaded photo becomes the kelompok's photo; the members' count stays as it is. */
export async function PUT(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await groupId(params);
    const input = validate(teamPhotoConfirmSchema, await readJson(request, 2_000));
    const actor = await adminActor();
    await adminSetTeamPhoto(id, input, actor.employeeId);
    return success(await photos(), "Foto kelompok tersimpan.");
  });
}

/** PATCH {reset: true}: the members' count back to 0, so they may upload 2 times again. */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await groupId(params);
    validate(teamPhotoAdminPatchSchema, await readJson(request, 200));
    await adminResetTeamPhotoCount(id);
    return success(await photos(), "Jatah ganti foto kembali 2 kali.");
  });
}

/** DELETE: the photo removed (the members' count stays). */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await groupId(params);
    const actor = await adminActor();
    await adminRemoveTeamPhoto(id, actor.employeeId);
    return success(await photos(), "Foto kelompok dihapus.");
  });
}
