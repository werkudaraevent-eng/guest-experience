import { redirect } from "next/navigation";
import { HostingLogin } from "@/components/hosting/HostingAuth";
import { safeHostingNext } from "@/lib/hosting/next";
import { hostingPath } from "@/lib/routes";
import { isSupabaseConfigured } from "@/lib/server/config";
import { currentMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Masuk" };

/** Masuk: Hosting's own sign-in page (the same employee account). Only a page of the app may be the way back. */
export default async function HostingSignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeHostingNext((await searchParams).next);
  if (isSupabaseConfigured() && await currentMember()) redirect(next ?? hostingPath.home);
  return <HostingLogin next={next} />;
}
