import { CameraScreen } from "@/components/main-wam/momen/CameraScreen";
import { isNavigator } from "@/lib/main-wam/navigator";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { cameraExtras } from "@/lib/server/main-wam/misi/deteksi";
import { instanGapMinutes } from "@/lib/main-wam/momen/filters";
import { nextInstanAt } from "@/lib/server/main-wam/momen/instan";
import { cameraScreen } from "@/lib/server/main-wam/momen/screens";
import { momenPointsNow, readPointRules } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kamera · WAM", robots: { index: false } };

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * U01–U05 and O04: the camera (photo sent when taken, Batalkan 5 s, queue offline, gallery). Area B. Two optional extras ride
 * along (KONTRAK §13, §40) in "Periksa fotomu": the people to tag and "Tandai lokasi", for the missions a photo may meet.
 */
export default async function KameraPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const toInstan = one(search.ke) === "instan";
  const context = await requireActionPage("foto", mainWamPath.camera({ sesi: one(search.sesi), ke: toInstan ? "instan" : undefined }));
  // Opened from Instan: an Instan, for everyone alike (no tags, missions or points). Before its migration the camera waits.
  if (toInstan) {
    const gapMinutes = instanGapMinutes(context.settings.moduleConfig);
    const [screen, next] = await Promise.all([cameraScreen(context, {}), nextInstanAt(context.viewer.id, gapMinutes).then(nextAt => ({ nextAt }), () => null)]);
    return <CameraScreen key="instan" {...screen} migrated={screen.migrated && !!next} instan={{ nextAt: next?.nextAt ?? null, gapMinutes }} />;
  }
  // Navigator WAM: no points and no missions, so no point rules and no mission detection; the editor says "tanpa poin".
  if (isNavigator(context.viewer)) {
    const [screen, extras] = await Promise.all([cameraScreen(context, search), cameraExtras(context)]);
    return <CameraScreen {...screen} candidates={extras.candidates} detect={false} points={null} asNavigator />;
  }
  // The editor's points note: the rules Admin set and when this person's next post earns again (never fails the camera).
  const [screen, extras, { rules }, pointsNow] = await Promise.all([
    cameraScreen(context, search), cameraExtras(context), readPointRules(), momenPointsNow(context.viewer.id).catch(() => null),
  ]);
  return <CameraScreen {...screen} candidates={extras.candidates} detect={extras.detect} points={{ rules, nextAt: pointsNow?.nextAt ?? null, bonusNextAt: pointsNow?.bonusNextAt ?? null }} />;
}
