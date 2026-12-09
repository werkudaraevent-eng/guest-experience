import { eventOfInvitation } from "@/lib/hosting/event";
import { guestTokenSchema } from "@/lib/hosting/schemas";
import { buildCalendar, calendarFileName, reminderChoices } from "@/lib/ics";
import { hostingGuestPath } from "@/lib/routes";
import { isSupabaseConfigured } from "@/lib/server/config";
import { readInvitation } from "@/lib/server/hosting/invitation";

export const dynamic = "force-dynamic";

/** GET .../kalender.ics?ingat=15|30|60: the visit as a calendar entry for the guest's phone (the guest page's own "Tambah ke kalender"). */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const gone = () => new Response("Undangan tidak ditemukan.", { status: 404 });
  const { token } = await params;
  if (!isSupabaseConfigured() || !guestTokenSchema.safeParse(token).success) return gone();
  const invitation = await readInvitation(token).catch(() => null);
  if (!invitation) return gone();
  const url = new URL(request.url);
  const asked = Number(url.searchParams.get("ingat"));
  const remind = (reminderChoices as readonly number[]).includes(asked) ? asked : 30;
  const event = eventOfInvitation(invitation);
  const body = buildCalendar(event, { scope: "all", remind, pageUrl: `${url.origin}${hostingGuestPath(token)}`, host: url.hostname });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${calendarFileName("kunjungan-werkudara", "all")}"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
