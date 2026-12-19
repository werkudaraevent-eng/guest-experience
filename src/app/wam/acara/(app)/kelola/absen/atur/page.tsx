import { AttendanceToggleScreen } from "@/components/main-wam/panitia/AttendanceToggleScreen";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { shownSessions } from "@/lib/server/main-wam/read";

export const dynamic = "force-dynamic";
export const metadata = { title: "Atur absen per sesi · WAM", robots: { index: false } };

export default async function AttendanceTogglePage() {
  await requireActionPage("kelola", "/wam2026/kelola/absen/atur");
  const { data } = await shownSessions().catch(() => ({ data: [] }));
  const initial = data.length
    ? data.map(s => ({
        id: s.id,
        title: s.title,
        time: s.startsAt.slice(11, 16).replace(":", "."),
        enabled: s.usesAttendance,
      }))
    : [
        { id: "ex-1", title: "Pemaparan departemen", time: "Rab, 6 Jan · 08.00", enabled: true },
        { id: "ex-2", title: "Opening dan introduction", time: "Sel, 5 Jan · 20.00", enabled: false },
        { id: "ex-3", title: "Debrief", time: "Jum, 8 Jan · 07.00", enabled: false },
      ];
  return <AttendanceToggleScreen initial={initial} />;
}
