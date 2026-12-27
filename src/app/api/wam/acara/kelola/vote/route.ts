import { voteControlSchema, voteSaveSchema } from "@/lib/main-wam/vote";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { apiOnlyFor } from "@/lib/server/main-wam/panitia/common";
import { recordOpening } from "@/lib/server/main-wam/panitia/pembuka";
import { controlVote, saveVote, voteBoard } from "@/lib/server/main-wam/vote";

export const dynamic = "force-dynamic";

/** GET: every Vote umum session with its count of voters; a closed one with its three winners (panitia). */
export async function GET() {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "lapangan");
    return success(await voteBoard(new Date()), "Vote dimuat.");
  });
}

const DONE = { buka: "Vote dibuka.", tutup: "Vote ditutup.", tambah: "Waktu vote ditambah.", tampilkan: "Juara tampil di layar.", sembunyikan: "Juara disembunyikan dari layar.", giliran: "Giliran penilaian diperbarui." } as const;

/** POST {id, action}: buka (for its duration) or tutup a session, tambah minutes to its countdown, giliran {optionId} for one judged in turns, tampilkan or sembunyikan its winners on the big screen (panitia); the answer is the board again. */
export async function POST(request: Request) {
  return handle(async () => {
    const { viewer } = apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const input = validate(voteControlSchema, await readJson(request, 1_000));
    const now = new Date();
    const board = await controlVote(input, now);
    if (input.action === "buka") await recordOpening("vote", input.id, viewer.id, now);
    return success(board, DONE[input.action]);
  });
}

/** PUT a vote's words, options and settings, from the phone on the spot (panitia): a new one, or changes to one also while it is open; its status and times stay. The answer is the board again and the vote's id. */
export async function PUT(request: Request) {
  return handle(async () => {
    apiOnlyFor(await requireMainWamApi(), "lapangan");
    checkOrigin(request);
    const input = validate(voteSaveSchema, await readJson(request, 8_000));
    const now = new Date();
    const { id } = await saveVote(input, now);
    return success({ id, board: await voteBoard(now) }, "Vote disimpan.");
  });
}
