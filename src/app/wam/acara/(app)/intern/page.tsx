import { redirect } from "next/navigation";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Beranda · WAM", robots: { index: false } };

/** The old intern page (sample data) is gone: Navigator WAM lives on Beranda itself (23 Dec 2026). */
export default async function InternPage() {
  await requireMainWamPage("/wam2026/intern");
  redirect(mainWamPath.home);
}
