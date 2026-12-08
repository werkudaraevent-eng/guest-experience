import { redirect } from "next/navigation";
import { HostingNewPassword } from "@/components/hosting/HostingAuth";
import { safeHostingNext } from "@/lib/hosting/next";
import { hostingPath } from "@/lib/routes";
import { currentMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Password baru" };

/** After signing in with the first password: pick a new one, or skip for now. Anyone else goes straight on. */
export default async function HostingNewPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeHostingNext((await searchParams).next) ?? hostingPath.home;
  const member = await currentMember();
  if (!member) redirect(hostingPath.login(next));
  if (!member.mustChangePassword) redirect(next);
  return <HostingNewPassword next={next} />;
}
