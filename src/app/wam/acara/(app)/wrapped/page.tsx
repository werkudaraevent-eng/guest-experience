import { WrappedScreen } from "@/components/main-wam/peserta/wrapped/WrappedScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "WAM Wrapped · WAM", robots: { index: false } };

export default async function WrappedPage() {
  const { viewer } = await requireMainWamPage("/wam2026/wrapped");
  return <WrappedScreen name={viewer.name} />;
}
