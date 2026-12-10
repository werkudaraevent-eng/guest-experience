import { z } from "zod";
import { songPatchSchema } from "@/lib/tv/songs";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { deleteSong, songsAdmin, updateSong } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
const schema = z.object({ id: z.uuid() });

/** PATCH {title?, artist?, lines?}: a song's name, singer, and lyrics with their times (any admin). */
export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id } = validate(schema, await params);
    await updateSong(id, validate(songPatchSchema, await readJson(request, 120_000)));
    return success(await songsAdmin(), "Lagu tersimpan.");
  });
}

/** DELETE: the song goes, with its audio (any admin). */
export async function DELETE(request: Request, { params }: Params) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const { id } = validate(schema, await params);
    await deleteSong(id);
    return success(await songsAdmin(), "Lagu dihapus.");
  });
}
