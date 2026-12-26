import { voteControlSchema } from "@/lib/main-wam/vote";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { controlVote, voteBoard } from "@/lib/server/main-wam/vote";

export const dynamic = "force-dynamic";

/** GET: every Vote umum session with its count of voters; a closed one with its three winners (panitia). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "kelola");
    return success(await voteBoard(new Date()), "Vote dimuat.");
  });
}

const DONE = { buka: "Vote dibuka.", tutup: "Vote ditutup.", tampilkan: "Juara tampil di layar.", sembunyikan: "Juara disembunyikan dari layar.", giliran: "Giliran penilaian diperbarui." } as const;

/** POST {id, action}: buka (for its duration) or tutup a session, giliran {optionId} for one judged in turns, tampilkan or sembunyikan its winners on the big screen (panitia); the answer is the board again. */
export async function POST(request: Request) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "kelola");
    checkOrigin(request);
    const input = validate(voteControlSchema, await readJson(request, 1_000));
    return success(await controlVote(input, new Date()), DONE[input.action]);
  });
}
