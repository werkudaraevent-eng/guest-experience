import { TokohSkeleton } from "@/components/main-wam/peserta/tokoh/TokohScreen";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Tokoh teman while it loads, inside the frame. Owner A (peserta). */
export default function Loading() {
  return <ScreenLoading><TokohSkeleton /></ScreenLoading>;
}
