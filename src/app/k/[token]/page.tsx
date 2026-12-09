import { EventExperience } from "@/components/guest/EventExperience";
import { eventMetadata, StorageMissing } from "@/app/_guest/pages";
import { eventOfInvitation, guestPageProps } from "@/lib/hosting/event";
import { guestTokenSchema } from "@/lib/hosting/schemas";
import type { Invitation } from "@/lib/hosting/invitation";
import { currentPhase } from "@/lib/event-phase";
import { ServiceError, isSupabaseConfigured } from "@/lib/server/config";
import { readInvitation } from "@/lib/server/hosting/invitation";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string }> };

async function load(token: string): Promise<{ invitation: Invitation } | { message: string }> {
  if (!guestTokenSchema.safeParse(token).success) return { message: "Undangan tidak ditemukan. Minta tautan baru dari yang mengundang Anda." };
  try { return { invitation: await readInvitation(token) }; }
  catch (error) { return { message: error instanceof ServiceError && error.status < 500 ? error.message : "Undangan belum bisa dibuka. Coba lagi sebentar." }; }
}

/** The preview names the visit only (never the guest), the way an event's personal link does. */
export async function generateMetadata({ params }: Params) {
  const { token } = await params;
  if (!isSupabaseConfigured() || !guestTokenSchema.safeParse(token).success) return eventMetadata(null, true);
  const loaded = await load(token);
  return eventMetadata("invitation" in loaded ? eventOfInvitation(loaded.invitation) : null, true);
}

/**
 * A guest's own invitation (/k/<token>, 8 Dec 2026): the same visit page as an event's (Welcome),
 * made up from the visit. The page, its confirmation and its "opened" count are the event's own;
 * only the answers go to Hosting (see /api/events/hosting).
 */
export default async function GuestInvitationPage({ params }: Params) {
  const { token } = await params;
  if (!isSupabaseConfigured()) return <StorageMissing />;
  const loaded = await load(token);
  if (!("invitation" in loaded)) return <main className="container landing"><div className="stack landing-inner">
    <p className="eyebrow">Undangan Werkudara</p>
    <h1>Undangan belum bisa dibuka</h1>
    <p>{loaded.message}</p>
  </div></main>;
  const invitation = loaded.invitation;
  const props = guestPageProps(invitation);
  return <EventExperience {...props} phase={currentPhase(props.event)} rsvpNeeds />;
}
