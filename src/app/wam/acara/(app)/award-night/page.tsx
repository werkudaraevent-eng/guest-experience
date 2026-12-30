import { AwardNightScreen } from "@/components/main-wam/peserta/award-night/AwardNightScreen";
import { wrappedVideoOf } from "@/lib/main-wam/wrapped";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { awardNightInfo, mySpecial } from "@/lib/server/main-wam/kiriman";
import { readWrappedVideo } from "@/lib/server/main-wam/wrapped";

export const dynamic = "force-dynamic";
export const metadata = { title: "Undangan Awarding Night · WAM", robots: { index: false } };

const JKT = { timeZone: "Asia/Jakarta" } as const;
const hourOf = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { ...JKT, hour: "2-digit", minute: "2-digit" }).replace(":", ".");

const dateOf = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { ...JKT, weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** The evening while its session is not published. */
const FALLBACK_START = "2027-01-07T18:00:00+07:00";

/** Undangan Award Night (Kiriman spesial): the person's name, the film when one is uploaded, then the invitation; its date, time and place from the published session. */
export default async function AwardNightPage() {
  const { viewer, settings } = await requireMainWamPage(mainWamPath.awardNight);
  const [info, mine, video] = await Promise.all([
    awardNightInfo().catch(() => null),
    mySpecial("undangan", viewer.id).catch(() => ({ received: false, seq: 0, total: 0, opened: false })),
    // Without the video (none uploaded, or storage not answering) Buka undangan leads to the invitation itself.
    readWrappedVideo("undangan").then(kept => wrappedVideoOf(kept, "undangan")).catch(() => null),
  ]);
  const evening = info?.startsAt ?? FALLBACK_START;
  return <AwardNightScreen
    fullName={viewer.fullName || viewer.name}
    dateLine={`${dateOf(evening)}, ${hourOf(evening)} WIB`}
    place={info?.place || settings.event.hotel || ""}
    sessionHref={info?.sessionId ? mainWamPath.session(info.sessionId) : null}
    dresscodeHref={mainWamPath.dresscode("award")}
    homeHref={mainWamPath.home}
    opened={mine.opened}
    video={video?.src ?? null}
  />;
}
