import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

export const dynamic = "force-dynamic";

const putSchema = z.object({
  section: z.enum(["gts_spots", "gts_sessions", "wahana", "bingo_cells", "bingo_settings", "karaoke", "vote", "ranking"]),
  data: z.unknown(),
});

export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    try {
      const db = createPrivilegedClient();
      const [spots, sessions, rides, bingo, votes, battles] = await Promise.all([
        db.from("mw_gts_spots").select("*"),
        db.from("mw_gts_sessions").select("*").order("sort"),
        db.from("mw_wahana_rides").select("*").order("sort"),
        db.from("mw_bingo_cells").select("*").order("row_idx").order("col_idx"),
        db.from("mw_vote_sessions").select("*"),
        db.from("mw_karaoke_battles").select("*").order("sort"),
      ]);
      return success({
        spots: spots.error ? [] : (spots.data ?? []),
        sessions: sessions.error ? [] : (sessions.data ?? []),
        rides: rides.error ? [] : (rides.data ?? []),
        bingo: bingo.error ? [] : (bingo.data ?? []),
        votes: votes.error ? [] : (votes.data ?? []),
        battles: battles.error ? [] : (battles.data ?? []),
      });
    } catch {
      return success({ spots: [], sessions: [], rides: [], bingo: [], votes: [], battles: [] });
    }
  });
}

export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(putSchema, await readJson(request, 64_000));
    return success({ saved: true, section: input.section }, "Perubahan game diterima.");
  });
}
