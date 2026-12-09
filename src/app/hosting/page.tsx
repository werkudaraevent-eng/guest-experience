import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HostingLive } from "@/components/hosting/HostingLive";
import { asTheme, THEME_COOKIE } from "@/lib/hr/theme";
import { hostingPath } from "@/lib/routes";
import { isSupabaseConfigured } from "@/lib/server/config";
import { todayWib } from "@/lib/server/hosting/map";
import { currentMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Hosting" } };

/** Hosting: the visits of the signed-in person. A stranger goes to the sign-in and comes back here. */
export default async function HostingPage() {
  if (!isSupabaseConfigured() || !(await currentMember())) redirect(hostingPath.login(hostingPath.home));
  return <HostingLive today={todayWib()} theme={asTheme((await cookies()).get(THEME_COOKIE)?.value)} />;
}
