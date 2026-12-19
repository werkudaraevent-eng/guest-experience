import { InternScreen } from "@/components/main-wam/intern/InternScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Intern · WAM", robots: { index: false } };

export default async function InternPage() {
  const { viewer } = await requireMainWamPage("/wam2026/intern");
  return <InternScreen name={viewer.name} />;
}
