import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { ServiceError } from "@/lib/server/config";
import { enforceRateLimit, readJson } from "@/lib/server/http";
import { handleStravaEvent, stravaConfig, webhookToken, type StravaEvent } from "@/lib/server/wellbeing/strava";

export const dynamic = "force-dynamic";

function sameToken(a: string | null, b: string): boolean {
  if (!a) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/** GET: Strava checks the webhook when it is made (Admin WLM → Pengaturan → Strava): echo its challenge, with our token. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const config = stravaConfig();
  if (!config || query.get("hub.mode") !== "subscribe" || !sameToken(query.get("hub.verify_token"), webhookToken(config.clientSecret))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({ "hub.challenge": query.get("hub.challenge") ?? "" });
}

/**
 * POST: one event (an activity made, changed or deleted; access removed). Strava wants an answer
 * within two seconds: it is answered at once and handled after (handleStravaEvent trusts nothing in it).
 */
export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, "strava-webhook", 240);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 429) {
      return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
    }
    throw error;
  }
  let event: StravaEvent | null = null;
  try { event = (await readJson(request, 20_000)) as StravaEvent; } catch { /* not JSON or oversized: nothing to do */ }
  if (event && typeof event === "object") {
    const received = event;
    after(async () => {
      try { await handleStravaEvent(received); }
      catch (error) { console.error("Strava event failed", received.object_type, received.aspect_type, error instanceof Error ? error.message : error); }
    });
  }
  return NextResponse.json({ ok: true });
}
