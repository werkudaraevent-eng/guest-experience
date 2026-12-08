import { GuestInvitation } from "@/components/hosting/GuestInvitation";
import type { Invitation } from "@/lib/hosting/invitation";
import { guestTokenSchema } from "@/lib/hosting/schemas";
import { ServiceError, isSupabaseConfigured } from "@/lib/server/config";
import { readInvitation } from "@/lib/server/hosting/invitation";

export const dynamic = "force-dynamic";

async function load(token: string): Promise<{ invitation: Invitation } | { message: string }> {
  if (!guestTokenSchema.safeParse(token).success) return { message: "Undangan tidak ditemukan. Minta tautan baru dari yang mengundang Anda." };
  if (!isSupabaseConfigured()) return { message: "Undangan belum bisa dibuka. Coba lagi sebentar." };
  try { return { invitation: await readInvitation(token) }; }
  catch (error) { return { message: error instanceof ServiceError && error.status < 500 ? error.message : "Undangan belum bisa dibuka. Coba lagi sebentar." }; }
}

/** A guest's own invitation: the visit's when, where and who, and the guest's own answers. Only this guest's line is read. */
export default async function GuestInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const loaded = await load(token);
  return <GuestInvitation token={token} invitation={"invitation" in loaded ? loaded.invitation : null} message={"message" in loaded ? loaded.message : ""} />;
}
