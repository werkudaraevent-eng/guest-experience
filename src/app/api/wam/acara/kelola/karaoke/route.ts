import { karaokeControlSchema } from "@/lib/main-wam/karaoke";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { practising } from "@/lib/main-wam/latihan";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { controlKaraoke, karaokeControlView } from "@/lib/server/main-wam/karaoke";
import { recordOpening } from "@/lib/server/main-wam/panitia/pembuka";

export const dynamic = "force-dynamic";

/** GET: the ruang kontrol Karaoke (performances, live state, vote counts of the kelompok on stage). Panitia only. */
export async function GET() {
  return handle(async () => {
    const { settings } = await requireActionApi("lapangan");
    return success(await karaokeControlView({ testing: settings.mode === "uji" || practising(settings, "karaoke") }), "Ruang kontrol dimuat.");
  });
}

/** POST {action, ...}: one step (open or close the scoring, next kelompok, pause, screen mode, shuffle the order, save or delete a performance, everything back to the start in mode uji). Panitia only. */
export async function POST(request: Request) {
  return handle(async () => {
    const { viewer, settings } = await requireActionApi("lapangan");
    checkOrigin(request);
    const input = validate(karaokeControlSchema, await readJson(request, 2_000));
    const view = await controlKaraoke(input, { testing: settings.mode === "uji" || practising(settings, "karaoke") });
    if (input.action === "vote_open" && view.live.activeId) await recordOpening("karaoke", view.live.activeId, viewer.id, new Date());
    return success(view, "Ruang kontrol diperbarui.");
  });
}
