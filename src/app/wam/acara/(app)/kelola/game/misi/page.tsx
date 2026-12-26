import { MisiReviewScreen } from "@/components/main-wam/panitia/MisiReviewScreen";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { pageNeedsModule } from "@/lib/server/main-wam/panitia/common";
import { panitiaMisiReview } from "@/lib/server/main-wam/panitia/misi-review";

export const dynamic = "force-dynamic";
export const metadata = { title: "Persetujuan Misi · WAM", robots: { index: false } };

export default async function PanitiaMisiReviewPage() {
  pageNeedsModule(await requireActionPage("lapangan", "/wam2026/kelola/game/misi"), "misi");
  return <MisiReviewScreen initial={await panitiaMisiReview()} />;
}
