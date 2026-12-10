import { songAudioStartSchema } from "@/lib/tv/songs";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { startSongAudio } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";

/** POST {songId, mime, size}: an upload address for a song's audio, and a token to confirm it with (any admin). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    return success(await startSongAudio(validate(songAudioStartSchema, await readJson(request, 2_000))), "Alamat unggah siap.");
  });
}
