import { favoritVoteSchema, karaokeVoteSchema } from "@/lib/main-wam/karaoke";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireGameApi } from "@/lib/server/main-wam/kunci";
import { karaokeView, voteFavorit, voteKaraoke } from "@/lib/server/main-wam/karaoke";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";

export const dynamic = "force-dynamic";

/** GET: Karaoke Night as my phone sees it (performances, live state, vote counts, my own scores for the kelompok on stage). */
export async function GET() {
  return handle(async () => {
    const context = await requireGameApi("karaoke", { readOnly: true });
    return success(await karaokeView(context), "Karaoke Night dimuat.");
  });
}

/** POST {turnId, score} from a participant or {turnId, ...criteria} from a BOD: my score for the kelompok on stage, replacing mine while the vote is open. {favorit}: my favourite of the second round, the same way. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireGameApi("karaoke");
    checkOrigin(request);
    const body = await readJson(request, 1_000);
    await limitPerson("karaoke-nilai", context.viewer.id, 60);
    if (body && typeof body === "object" && "favorit" in body) return success(await voteFavorit(context, validate(favoritVoteSchema, body).favorit), "Pilihanmu terkirim.");
    const input = validate(karaokeVoteSchema, body);
    return success(await voteKaraoke(context, input), "Nilaimu terkirim.");
  });
}
