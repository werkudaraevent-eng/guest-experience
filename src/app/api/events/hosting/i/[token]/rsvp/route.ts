import { guestTokenSchema } from "@/lib/hosting/schemas";
import { saveRsvp } from "@/lib/server/hosting/invitation";
import { checkOrigin, enforceRateLimit, handle, readJson, success, validate } from "@/lib/server/http";
import { rsvpSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * A Hosting guest's confirmation (8 Dec 2026). The guest page of a visit is the page of an event
 * (Welcome), made up from the visit, and sends its answer where an event's would: this static
 * segment ("hosting") is read before the event's [slug] one, so it never reaches the events table.
 * An event cannot be called "hosting" for the same reason. The token (32 hex) is the guest's own.
 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-tamu-rsvp", 30);
    const token = validate(guestTokenSchema, (await params).token);
    const payload = validate(rsvpSchema, await readJson(request, 30_000));
    return success(await saveRsvp(token, payload), "Konfirmasi kehadiran tersimpan. Jawaban dapat diperbarui sampai kunjungan.");
  });
}
