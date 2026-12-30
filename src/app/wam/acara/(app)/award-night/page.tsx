import { AwardNightScreen } from "@/components/main-wam/peserta/award-night/AwardNightScreen";
import { serialLabel } from "@/lib/main-wam/kiriman";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { awardNightInfo, mySpecial } from "@/lib/server/main-wam/kiriman";

export const dynamic = "force-dynamic";
export const metadata = { title: "Undangan Awarding Night · WAM", robots: { index: false } };

const JKT = { timeZone: "Asia/Jakarta" } as const;
const dayOf = (iso: string) => {
  const date = new Date(iso);
  return `${date.toLocaleDateString("id-ID", { ...JKT, weekday: "long" })}\n${date.toLocaleDateString("id-ID", { ...JKT, day: "numeric", month: "short" })}`;
};
const hourOf = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { ...JKT, hour: "2-digit", minute: "2-digit" }).replace(":", ".");

/** Undangan Award Night (Kiriman spesial): the envelope, then the invitation; its date, time and place from the published session. */
export default async function AwardNightPage() {
  const { viewer, settings } = await requireMainWamPage(mainWamPath.awardNight);
  const [info, mine] = await Promise.all([
    awardNightInfo().catch(() => null),
    mySpecial("undangan", viewer.id).catch(() => ({ received: false, seq: 0, total: 0, opened: false })),
  ]);
  const start = info?.startsAt ?? null;
  const end = info?.endsAt ?? null;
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
  />;
}
