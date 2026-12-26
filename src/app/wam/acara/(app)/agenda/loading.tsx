import { AgendaSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Agenda while it loads (P03__status#memuat), inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><AgendaSkeleton /></ScreenLoading>;
}
