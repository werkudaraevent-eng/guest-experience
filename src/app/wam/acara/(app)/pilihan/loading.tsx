import { ChoiceSkeleton } from "@/components/main-wam/pilihan/ChoiceSkeleton";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Pilihan while it loads, inside the frame. */
export default function Loading() {
  return <ScreenLoading><ChoiceSkeleton /></ScreenLoading>;
}
