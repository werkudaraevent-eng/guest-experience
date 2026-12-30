import { AwardNightScreen } from "@/components/main-wam/peserta/award-night/AwardNightScreen";
import { serialLabel } from "@/lib/main-wam/kiriman";
import { wrappedVideoOf } from "@/lib/main-wam/wrapped";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { awardNightInfo, mySpecial } from "@/lib/server/main-wam/kiriman";
import { readWrappedVideo } from "@/lib/server/main-wam/wrapped";

export const dynamic = "force-dynamic";
export const metadata = { title: "Undangan Awarding Night · WAM", robots: { index: false } };

const JKT = { timeZone: "Asia/Jakarta" } as const;
const dayOf = (iso: string) => {
  const date = new Date(iso);
  return `${date.toLocaleDateString("id-ID", { ...JKT, weekday: "long" })}\n${date.toLocaleDateString("id-ID", { ...JKT, day: "numeric", month: "short" })}`;
};
const hourOf = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { ...JKT, hour: "2-digit", minute: "2-digit" }).replace(":", ".");

const dateOf = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { ...JKT, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dayKey = (date: Date) => date.toLocaleDateString("en-CA", JKT);
/** The evening while its session is not published. */
const FALLBACK_START = "2027-01-07T18:00:00+07:00";

/** Undangan Award Night (Kiriman spesial): the envelope, its opening video when one is uploaded, then the invitation; its date, time and place from the published session. */
export default async function AwardNightPage() {
  const { viewer, settings } = await requireMainWamPage(mainWamPath.awardNight);
  const [info, mine, video] = await Promise.all([
    awardNightInfo().catch(() => null),
    mySpecial("undangan", viewer.id).catch(() => ({ received: false, seq: 0, total: 0, opened: false })),
    // Without the video (none uploaded, or storage not answering) the envelope opens onto the invitation.
    readWrappedVideo("undangan").then(kept => wrappedVideoOf(kept, "undangan")).catch(() => null),
  ]);
  const start = info?.startsAt ?? null;
  const end = info?.endsAt ?? null;
  const evening = start ?? FALLBACK_START;
  return <AwardNightScreen
    fullName={viewer.fullName || viewer.name}
    day={start ? dayOf(start) : "Kamis\n7 Jan"}
    time={start ? (end ? `${hourOf(start)}\nsampai ${hourOf(end)}` : hourOf(start)) : "18.00"}
    place={info?.place || settings.event.hotel || ""}
    dresscode=""
    sessionHref={info?.sessionId ? mainWamPath.session(info.sessionId) : null}
    dresscodeHref={mainWamPath.dresscode("award")}
    serial={mine.received ? serialLabel(mine.seq, mine.total) : null}
    opened={mine.opened}
    video={video?.src ?? null}
    dateLine={`${dateOf(evening)}, ${hourOf(evening)} WIB`}
    tonight={dayKey(new Date(evening)) === dayKey(new Date())}
  />;
}
