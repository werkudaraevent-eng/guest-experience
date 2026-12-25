import { ListSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Notifikasi while it loads, inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><ListSkeleton label="Memuat notifikasi" groups={[4, 2]} /></ScreenLoading>;
}
