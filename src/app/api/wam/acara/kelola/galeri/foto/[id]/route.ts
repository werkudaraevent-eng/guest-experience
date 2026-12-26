import { z } from "zod";
import { checkOrigin, handle, success, validate } from "@/lib/server/http";
import { deleteTeamPhoto } from "@/lib/server/main-wam/fotografer/team";
import { requireActionApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** DELETE: one's own photo out of Galeri (Panitia WAM: anyone's of the team); its files go too. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    const { viewer } = await requireActionApi("lapangan");
    await deleteTeamPhoto(viewer, validate(z.uuid("Foto tidak dikenali."), (await params).id));
    return success(null, "Foto dihapus.");
  });
}
