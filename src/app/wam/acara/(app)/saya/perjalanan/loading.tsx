import { TravelSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Perjalanan while it loads, inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><TravelSkeleton /></ScreenLoading>;
}
