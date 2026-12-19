import { z } from "zod";
import { ServiceError } from "@/lib/server/config";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { mwMissing } from "@/lib/server/main-wam/errors";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { missionSettings } from "@/lib/server/main-wam/misi/read";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ open: z.boolean() }).strict();

/** GET: baca status tampil/sembunyi peringkat untuk peserta (khusus panitia). */
export async function GET() {
  return handle(async () => {
    await requireActionApi("kelola");
    const settings = await missionSettings();
    return success({ open: settings.leaderboardOpen }, "Status peringkat dimuat.");
  });
}

/** PUT { open: boolean }: nyalakan atau sembunyikan peringkat di Beranda, Misi, dan Klasemen. */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireActionApi("kelola");
    checkOrigin(request);
    const input = validate(bodySchema, await readJson(request, 500));
    const current = await missionSettings();
    const { data, error } = await createPrivilegedClient()
      .from("mw_mission_settings")
      .upsert(
        {
          id: true,
          default_radius_m: current.defaultRadiusM,
          max_accuracy_m: current.maxAccuracyM,
          leaderboard_open: input.open,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      )
      .select("leaderboard_open")
      .single();
    if (error) {
      if (mwMissing(error)) throw new ServiceError(503, "Tabel pengaturan peringkat belum dimigrasi.");
      throw new ServiceError(500, "Pengaturan peringkat belum bisa disimpan.");
    }
    const open = (data as { leaderboard_open?: boolean } | null)?.leaderboard_open === true;
    return success(
      { open },
      open ? "Peringkat ditampilkan ke peserta." : "Peringkat disembunyikan dari peserta.",
    );
  });
}
