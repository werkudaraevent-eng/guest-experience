import { ListSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Bantuan while it loads, inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><ListSkeleton label="Memuat bantuan" groups={[3, 1]} /></ScreenLoading>;
}
