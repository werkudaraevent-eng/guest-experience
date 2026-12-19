import { AwardNightScreen } from "@/components/main-wam/peserta/award-night/AwardNightScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Undangan Award Night · WAM", robots: { index: false } };

export default async function AwardNightPage() {
  const { viewer, settings } = await requireMainWamPage("/wam2026/award-night");
  return <AwardNightScreen fullName={viewer.fullName || viewer.name} venue={settings.event.hotel || "Ballroom Hotel, Kota Batu"} />;
}
