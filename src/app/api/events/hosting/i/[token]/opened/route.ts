import { guestTokenSchema } from "@/lib/hosting/schemas";
import { markOpened } from "@/lib/server/hosting/invitation";
import { checkOrigin, enforceRateLimit, handle, success } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * The guest's browser reports that their page was shown (see ../rsvp/route.ts for why this lives
 * under "hosting"). Link-preview crawlers do not run scripts, so a WhatsApp preview does not count.
 * The answer never says whether the token exists.
 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    await enforceRateLimit(request, "hosting-tamu-dibuka", 60);
    const parsed = guestTokenSchema.safeParse((await params).token);
    if (parsed.success) await markOpened(parsed.data);
    return success(null, "Tercatat.");
  });
}
