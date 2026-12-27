import { handle, success } from "@/lib/server/http";
import { teamPhotos } from "@/lib/server/main-wam/fotografer/team";
import { requireActionApi } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** GET ?sebelum=<cursor>: photos the team sent to Galeri, newest capture first: a Navigator's own, everyone's for Panitia WAM. */
export async function GET(request: Request) {
  return handle(async () => {
    const { viewer } = await requireActionApi("lapangan");
    return success(await teamPhotos(viewer, new URL(request.url).searchParams.get("sebelum")), "Foto dimuat.");
  });
}
