import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { HostingApp } from "@/components/hosting/HostingApp";
import { jakarta } from "@/components/hr/font";
import { marcellus } from "@/components/tv/font";
import hr from "@/components/hr/hr.module.css";
import { LangProvider } from "@/components/hr/lang";
import { asTheme, THEME_COOKIE } from "@/lib/hr/theme";
import type { HostingProfile } from "@/lib/hosting/profile";
import { prototypeVisits } from "@/lib/hosting/visit";
import { viewerOf } from "@/lib/server/hosting/access";
import { currentMember } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";

/** Whoever is signed in on this computer (the one WAM / Journey account), or null: the prototype then uses a made-up person. */
async function signedIn() {
  try {
    const member = await currentMember();
    if (!member) return null;
    const viewer = await viewerOf(member);
    const profile: HostingProfile = { name: member.name, nickname: member.nickname ?? "", photo: member.photo, position: member.position ?? "", department: member.department ?? "" };
    return { profile, manager: viewer.manager };
  } catch { return null; }
}

/**
 * Prototype of Hosting (8 Dec 2026), the phone app for office visits: the committee fills in only
 * the event and the guests. Made-up visits and guests, kept in memory (nothing is saved); the
 * WhatsApp button opens a real wa.me link with the message ready. Look and parts are WG People's.
 * Signed in on this computer (9 Dec 2026)? The person is then you, with your own profile and role, and the made-up visits are yours.
 */
export default async function DevHostingPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const theme = asTheme((await cookies()).get(THEME_COOKIE)?.value);
  const who = await signedIn();
  return <div id="wg-tema" className={`${jakarta.variable} ${marcellus.variable} ${hr.theme}`} data-tema={theme} lang="id"><LangProvider initial="id">
    {who
      ? <HostingApp me={who.profile.name} profile={who.profile} manager={who.manager} initialVisits={prototypeVisits(who.profile.name)} initialPosition={who.profile.position} theme={theme} />
      : <HostingApp theme={theme} />}
  </LangProvider></div>;
}
