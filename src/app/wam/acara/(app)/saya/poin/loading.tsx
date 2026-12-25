import { PointHistorySkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Riwayat poin while it loads, inside the frame (the total, then the rows). */
export default function Loading() {
  return <ScreenLoading><PointHistorySkeleton /></ScreenLoading>;
}
