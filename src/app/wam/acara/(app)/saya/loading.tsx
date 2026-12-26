import { ListSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Saya while it loads, inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><ListSkeleton label="Memuat saya" groups={[2, 2, 3]} /></ScreenLoading>;
}
