import { PointHistorySkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Rincian poin while it loads, inside the frame (the total with its parts, then the rows). */
export default function Loading() {
  return <ScreenLoading><PointHistorySkeleton /></ScreenLoading>;
}
