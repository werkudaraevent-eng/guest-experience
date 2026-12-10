import { songCreateSchema } from "@/lib/tv/songs";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { createSong, songsAdmin } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";

/** GET: the songs of Lirik lagu (any admin). */
export async function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await songsAdmin(), "Daftar lagu dimuat.");
  });
}

/** POST {title, artist?, lines?}: a new song; answers with the list and the new song's id (any admin). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = await createSong(validate(songCreateSchema, await readJson(request, 120_000)));
    return success({ ...await songsAdmin(), id }, "Lagu ditambahkan.");
  });
}
