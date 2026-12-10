import { songAudioConfirmSchema } from "@/lib/tv/songs";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { confirmSongAudio, songsAdmin } from "@/lib/server/tv/songs";

export const dynamic = "force-dynamic";

/** POST {songId, mime, size, key, token, duration?}: the audio is in storage; check it and keep it with the song (any admin). */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    await confirmSongAudio(validate(songAudioConfirmSchema, await readJson(request, 4_000)));
    return success(await songsAdmin(), "Audio tersimpan.");
  });
}
