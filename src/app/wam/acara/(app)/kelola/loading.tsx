import { PanitiaSkeleton } from "@/components/main-wam/panitia/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** The Panitia hub while it loads (K01), inside the frame. */
export default function Loading() {
  return <ScreenLoading><PanitiaSkeleton /></ScreenLoading>;
}
