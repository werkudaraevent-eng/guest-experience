import { StackSkeleton } from "@/components/main-wam/momen/Skeletons";
import { ScreenLoading } from "@/components/main-wam/shell";

/** Momen while it loads: the filter row, a card-shaped block and the actions, inside the frame. */
export default function Loading() {
  return <ScreenLoading><StackSkeleton /></ScreenLoading>;
}
