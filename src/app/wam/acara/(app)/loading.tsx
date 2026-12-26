import { BerandaSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Beranda while it loads (P01__status#memuat), inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><BerandaSkeleton /></ScreenLoading>;
}
