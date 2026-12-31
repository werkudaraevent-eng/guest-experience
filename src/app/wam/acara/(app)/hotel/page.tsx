import { notFound } from "next/navigation";
import { KeepScreen } from "@/components/main-wam/shell";
import { HotelScreen } from "@/components/main-wam/tempat/HotelScreen";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadHotelGuide } from "@/lib/server/main-wam/tempat";

export const dynamic = "force-dynamic";
/** What is here seldom changes: a tap within five minutes shows it without asking the server (KeepScreen, `freshFor`). */
export const unstable_dynamicStaleTime = 300;
export const metadata = { title: "Info hotel · WAM", robots: { index: false } };

/** The hotel (owner, 31 Dec 2026): rooms, places to eat, facilities, rides. Not there until its texts are published. */
export default async function HotelPage() {
  await requireMainWamPage(mainWamPath.hotel);
  const hotel = await loadHotelGuide();
  if (!hotel) notFound();
  return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><HotelScreen hotel={hotel} /></KeepScreen>;
}
