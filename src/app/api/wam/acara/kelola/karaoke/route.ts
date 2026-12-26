import { karaokeControlSchema } from "@/lib/main-wam/karaoke";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireActionApi } from "@/lib/server/main-wam/gate";
import { controlKaraoke, karaokeControlView } from "@/lib/server/main-wam/karaoke";

export const dynamic = "force-dynamic";

/** GET: the ruang kontrol Karaoke (performances, live state, vote counts of the kelompok on stage). Panitia only. */
export async function GET() {
  return handle(async () => {
    await requireActionApi("kelola");
    return success(await karaokeControlView(), "Ruang kontrol dimuat.");
  });
}

/** POST {action, ...}: one step (open or close the scoring, next kelompok, pause, screen mode, shuffle the order, save or delete a performance). Panitia only. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireActionApi("kelola");
    checkOrigin(request);
    const input = validate(karaokeControlSchema, await readJson(request, 2_000));
    return success(await controlKaraoke(input), "Ruang kontrol diperbarui.");
  });
}
