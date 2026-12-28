import { karaokeVoteSchema } from "@/lib/main-wam/karaoke";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { karaokeView, voteKaraoke } from "@/lib/server/main-wam/karaoke";
import { limitPerson } from "@/lib/server/main-wam/peserta/limit";

export const dynamic = "force-dynamic";

/** GET: Karaoke Battle as my phone sees it (performances, live state, vote counts, my own scores for the kelompok on stage). */
export async function GET() {
  return handle(async () => {
    const context = await requireMainWamApi({ readOnly: true });
    return success(await karaokeView(context), "Karaoke Battle dimuat.");
  });
}

/** POST {turnId, score} from a participant or {turnId, ...criteria} from a BOD: my score for the kelompok on stage, replacing mine while the vote is open. */
export async function POST(request: Request) {
  return handle(async () => {
    const context = await requireMainWamApi();
    checkOrigin(request);
    const input = validate(karaokeVoteSchema, await readJson(request, 1_000));
    await limitPerson("karaoke-nilai", context.viewer.id, 60);
    return success(await voteKaraoke(context, input), "Nilaimu terkirim.");
  });
}
