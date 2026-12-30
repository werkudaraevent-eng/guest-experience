import type { ReactNode } from "react";
import { RoomFrame } from "@/components/booking/RoomFrame";
import { managesFacilities } from "@/lib/pra-wam/roles";
import { currentMember } from "@/lib/server/pra-wam/session";
import { readWamTheme } from "@/lib/server/pra-wam/theme";

/**
 * Every Booking Ruangan page shares one frame. The pages check the sign-in themselves
 * (requireBookingPage sends a stranger to its own sign-in and back); with no one signed in there is
 * no frame to draw.
 */
export default async function BookingAppLayout({ children }: { children: ReactNode }) {
  const member = await currentMember();
  if (!member) return children;
  const { id, name, nickname, department, photo } = member;
  return <RoomFrame member={{ id, name, nickname, department, photo }} canManage={managesFacilities(member)} theme={await readWamTheme()}>{children}</RoomFrame>;
}
